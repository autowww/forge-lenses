"""Quality gates for deploy orchestration."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.pipeline_spec import (
    environment_by_id,
    gates_for_environment,
    load_pipeline_for_project,
)
from lenses.deploy_orchestrator.state import (
    get_release,
    list_gate_evidence,
    load_state,
    store_gate_evidence,
)
from lenses.sandbox.fleet_client import submit_docker_argv_job, wait_for_job


def in_freeze_window(env: dict[str, Any], *, now: datetime | None = None) -> tuple[bool, str]:
    windows = env.get("freeze_windows") or []
    if not windows:
        return False, ""
    instant = now or datetime.now(tz=ZoneInfo("UTC"))
    for win in windows:
        if not isinstance(win, dict):
            continue
        tz_name = str(win.get("tz") or "UTC")
        try:
            tz = ZoneInfo(tz_name)
        except Exception:
            tz = ZoneInfo("UTC")
        local = instant.astimezone(tz)
        day = local.strftime("%a").lower()[:3]
        days = [str(d).lower()[:3] for d in (win.get("days") or [])]
        if day not in days:
            continue
        start = str(win.get("from") or "00:00")
        end = str(win.get("to") or "23:59")
        hm = local.strftime("%H:%M")
        if start <= hm <= end:
            return True, f"freeze_window_active:{start}-{end}:{tz_name}"
    return False, ""


def required_gates_passed(
    workspace_root: Path,
    *,
    project: str,
    environment: str,
    release_id: str,
    digest: str,
) -> tuple[bool, list[str]]:
    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return False, [str(pl.get("error") or "pipeline_missing")]
    gates = gates_for_environment(pl["pipeline"], environment)
    doc = load_state(workspace_root)
    evidence = {row.get("gate_id"): row for row in list_gate_evidence(doc, release_id, digest)}
    failures: list[str] = []
    for gate in gates:
        if not gate.get("required"):
            continue
        gid = str(gate.get("id") or "")
        row = evidence.get(gid)
        if not row or str(row.get("status") or "") != "pass":
            failures.append(gid or "unknown_gate")
    return len(failures) == 0, failures


def run_gate(
    workspace_root: Path,
    *,
    project: str,
    release_id: str,
    gate: dict[str, Any],
    digest: str,
) -> dict[str, Any]:
    kind = str(gate.get("kind") or "")
    gate_id = str(gate.get("id") or "")
    pl = load_pipeline_for_project(workspace_root, project)
    pipeline = pl.get("pipeline") if pl.get("ok") else {}
    env = environment_by_id(pipeline or {}, str(gate.get("environment") or ""))
    try:
        if kind == "http_probe":
            result = _gate_http_probe(env, gate)
        elif kind == "schema_head_match":
            result = _gate_schema_head(workspace_root, env, gate, digest)
        elif kind == "digest_match":
            result = _gate_digest_match(workspace_root, env, gate, digest)
        elif kind == "rehearsal":
            result = _gate_rehearsal(workspace_root, release_id, gate)
        elif kind == "fleet_job":
            result = _gate_fleet_job(workspace_root, release_id, gate)
        elif kind == "manual":
            result = {"status": "pending", "detail": "awaiting_attestation"}
        else:
            result = {"status": "fail", "detail": f"unknown_gate_kind:{kind}"}
    except Exception as ex:
        result = {"status": "fail", "detail": str(ex)[:400]}
    row = store_gate_evidence(
        workspace_root,
        release_id=release_id,
        digest=digest,
        gate_id=gate_id,
        status=str(result.get("status") or "fail"),
        evidence=result,
    )
    return {"ok": True, "gate_id": gate_id, "evidence": row}


def run_gates_for_release(
    workspace_root: Path,
    *,
    project: str,
    release_id: str,
    gate_id: str | None = None,
) -> dict[str, Any]:
    doc = load_state(workspace_root)
    release = get_release(doc, release_id)
    if release is None:
        return {"ok": False, "error": "release_not_found"}
    env_id = str(release.get("environment") or "")
    digest = str(release.get("digest") or "")
    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return pl
    gates = gates_for_environment(pl["pipeline"], env_id)
    if gate_id:
        gates = [g for g in gates if str(g.get("id") or "") == gate_id]
    results = [
        run_gate(workspace_root, project=project, release_id=release_id, gate=g, digest=digest) for g in gates
    ]
    return {"ok": True, "release_id": release_id, "results": results}


def attest_manual_gate(
    workspace_root: Path,
    *,
    release_id: str,
    gate_id: str,
    digest: str,
    note: str = "",
) -> dict[str, Any]:
    row = store_gate_evidence(
        workspace_root,
        release_id=release_id,
        digest=digest,
        gate_id=gate_id,
        status="pass",
        evidence={"status": "pass", "attestation": note, "kind": "manual"},
    )
    return {"ok": True, "evidence": row}


def _gate_http_probe(env: dict[str, Any] | None, gate: dict[str, Any]) -> dict[str, Any]:
    if not env:
        return {"status": "fail", "detail": "environment_missing"}
    port = int(env.get("host_port") or 0)
    path = str(gate.get("path") or "/health")
    url = f"http://127.0.0.1:{port}{path}"
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=8.0) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            code = int(getattr(resp, "status", 200) or 200)
    except (urllib.error.URLError, OSError) as ex:
        return {"status": "fail", "detail": str(ex)[:300], "url": url}
    expect = gate.get("expect") if isinstance(gate.get("expect"), dict) else {}
    parsed: dict[str, Any] = {}
    if body.strip().startswith("{"):
        try:
            parsed = json.loads(body)
        except json.JSONDecodeError:
            parsed = {}
    for key, val in expect.items():
        if str(parsed.get(key) or "") != str(val):
            return {"status": "fail", "detail": f"expect_mismatch:{key}", "url": url, "http_status": code}
    return {"status": "pass", "url": url, "http_status": code}


def _gate_schema_head(
    workspace_root: Path,
    env: dict[str, Any] | None,
    gate: dict[str, Any],
    digest: str,
) -> dict[str, Any]:
    if not env:
        return {"status": "fail", "detail": "environment_missing"}
    dep = fleet_deploy_client.get_app_deployment(workspace_root, str(env.get("container_service_id") or ""))
    health = dep.get("health") if isinstance(dep.get("health"), dict) else {}
    desired = str((gate.get("expect") or {}).get("schema_head") or "head")
    actual = str(health.get("schema_head") or dep.get("schema_head") or "")
    if desired and actual and desired == actual:
        return {"status": "pass", "schema_head": actual}
    if not actual:
        return {"status": "pending", "detail": "schema_head_unavailable"}
    return {"status": "fail", "detail": "schema_head_mismatch", "expected": desired, "actual": actual}


def _gate_digest_match(
    workspace_root: Path,
    env: dict[str, Any] | None,
    gate: dict[str, Any],
    digest: str,
) -> dict[str, Any]:
    if not digest:
        return {"status": "fail", "detail": "release_digest_missing"}
    if not env:
        return {"status": "fail", "detail": "environment_missing"}
    dep = fleet_deploy_client.get_app_deployment(workspace_root, str(env.get("container_service_id") or ""))
    actual = str(dep.get("digest") or "")
    if not actual:
        return {"status": "pending", "detail": "fleet_digest_unavailable"}
    ok = actual == digest or actual.endswith(digest) or digest.endswith(actual)
    return {
        "status": "pass" if ok else "fail",
        "expected": digest,
        "actual": actual,
        "bound": ok,
    }


def _gate_rehearsal(workspace_root: Path, release_id: str, gate: dict[str, Any]) -> dict[str, Any]:
    report = workspace_root / ".lenses-local" / f"rehearsal-{release_id}.json"
    if not report.is_file():
        return {"status": "fail", "detail": "rehearsal_report_missing", "path": str(report)}
    try:
        doc = json.loads(report.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as ex:
        return {"status": "fail", "detail": str(ex)[:200]}
    if isinstance(doc, dict) and doc.get("ok") is True:
        return {"status": "pass", "report": doc}
    return {"status": "fail", "detail": "rehearsal_not_ok", "report": doc}


def _gate_fleet_job(workspace_root: Path, release_id: str, gate: dict[str, Any]) -> dict[str, Any]:
    argv = [str(x) for x in (gate.get("argv") or []) if str(x).strip()]
    if not argv:
        return {"status": "fail", "detail": "argv_missing"}
    jid, base, token = submit_docker_argv_job(
        workspace_root,
        argv=argv,
        session_id=f"deploy-gate:{release_id}:{gate.get('id')}",
        meta={"deploy_gate": str(gate.get("id") or "")},
    )
    result = wait_for_job(workspace_root, jid, fleet_base=base, fleet_token=token, max_wait_s=600.0)
    exit_code = result.get("exit_code")
    ok = str(result.get("status") or "").lower() == "completed" and int(exit_code or 1) == 0
    return {
        "status": "pass" if ok else "fail",
        "job_id": jid,
        "exit_code": exit_code,
        "stderr": str(result.get("stderr") or "")[:500],
    }
