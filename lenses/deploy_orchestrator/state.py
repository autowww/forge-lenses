"""Persist deploy orchestration state and sync orchestration graph entities."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from lenses.bridge.methodology_service import upsert_ogs_entity
from lenses.deploy_orchestrator.pipeline_spec import gates_for_environment, load_pipeline_for_project
from lenses.orchestration_graph.constants import EDGE_KINDS
from lenses.orchestration_graph.db import connect

SCHEMA_VERSION = 1
SOURCE = "deploy_orchestrator"


def state_path(workspace_root: Path) -> Path:
    local = workspace_root.resolve() / ".lenses-local"
    local.mkdir(parents=True, exist_ok=True)
    return local / "deploy-orchestration.json"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def empty_state() -> dict[str, Any]:
    return {
        "schema_version": SCHEMA_VERSION,
        "releases": {},
        "gates_evidence": {},
        "approvals": [],
        "rollbacks": [],
    }


def load_state(workspace_root: Path) -> dict[str, Any]:
    p = state_path(workspace_root)
    if not p.is_file():
        return empty_state()
    try:
        doc = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return empty_state()
    if not isinstance(doc, dict):
        return empty_state()
    doc.setdefault("schema_version", SCHEMA_VERSION)
    doc.setdefault("releases", {})
    doc.setdefault("gates_evidence", {})
    doc.setdefault("approvals", [])
    doc.setdefault("rollbacks", [])
    return doc


def save_state(workspace_root: Path, doc: dict[str, Any]) -> None:
    p = state_path(workspace_root)
    p.write_text(json.dumps(doc, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def evidence_key(release_id: str, digest: str, gate_id: str) -> str:
    return f"{release_id}|{digest}|{gate_id}"


def get_release(doc: dict[str, Any], release_id: str) -> dict[str, Any] | None:
    rel = (doc.get("releases") or {}).get(release_id)
    return rel if isinstance(rel, dict) else None


def create_release(
    workspace_root: Path,
    *,
    project: str,
    environment: str,
    digest: str = "",
    ref: str = "",
) -> dict[str, Any]:
    doc = load_state(workspace_root)
    rid = f"rel-{uuid.uuid4().hex[:12]}"
    now = _now()
    rec = {
        "id": rid,
        "project": project,
        "environment": environment,
        "digest": str(digest or "").strip(),
        "ref": str(ref or "").strip(),
        "status": "pending",
        "created_at": now,
        "updated_at": now,
    }
    doc["releases"][rid] = rec
    save_state(workspace_root, doc)
    sync_release_graph(workspace_root, rec)
    return rec


def update_release(workspace_root: Path, release_id: str, **fields: Any) -> dict[str, Any] | None:
    doc = load_state(workspace_root)
    rec = get_release(doc, release_id)
    if rec is None:
        return None
    rec.update({k: v for k, v in fields.items() if v is not None})
    rec["updated_at"] = _now()
    doc["releases"][release_id] = rec
    save_state(workspace_root, doc)
    sync_release_graph(workspace_root, rec)
    return rec


def store_gate_evidence(
    workspace_root: Path,
    *,
    release_id: str,
    digest: str,
    gate_id: str,
    status: str,
    evidence: dict[str, Any] | None = None,
) -> dict[str, Any]:
    doc = load_state(workspace_root)
    key = evidence_key(release_id, digest, gate_id)
    row = {
        "release_id": release_id,
        "digest": digest,
        "gate_id": gate_id,
        "status": status,
        "evidence": evidence or {},
        "updated_at": _now(),
    }
    doc["gates_evidence"][key] = row
    save_state(workspace_root, doc)
    sync_gate_graph(workspace_root, row)
    return row


def list_gate_evidence(doc: dict[str, Any], release_id: str, digest: str) -> list[dict[str, Any]]:
    prefix = f"{release_id}|{digest}|"
    out: list[dict[str, Any]] = []
    for key, row in (doc.get("gates_evidence") or {}).items():
        if str(key).startswith(prefix) and isinstance(row, dict):
            out.append(row)
    return out


def record_approval(workspace_root: Path, *, release_id: str, note: str = "") -> dict[str, Any]:
    doc = load_state(workspace_root)
    row = {"release_id": release_id, "note": note, "approved_at": _now()}
    doc.setdefault("approvals", []).append(row)
    save_state(workspace_root, doc)
    sync_approval_graph(workspace_root, row)
    return row


def _upsert_edge(conn, from_id: str, to_id: str, kind: str) -> None:
    if kind not in EDGE_KINDS:
        raise ValueError(f"invalid edge kind: {kind}")
    now = _now()
    eid = f"ogs:deploy:edge:{from_id}:{to_id}:{kind}"
    conn.execute(
        """
        INSERT OR REPLACE INTO ogs_edge (
          id, from_id, to_id, kind, payload_json, source_system, source_record_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (eid, from_id, to_id, kind, "{}", SOURCE, "", now),
    )


def sync_release_graph(workspace_root: Path, release: dict[str, Any]) -> None:
    conn = connect(workspace_root)
    if conn is None:
        return
    try:
        rid = str(release.get("id") or "")
        project = str(release.get("project") or "")
        env_id = str(release.get("environment") or "")
        env_entity = f"ogs:deploy:env:{project}:{env_id}"
        rel_entity = f"ogs:deploy:release:{rid}"
        build_entity = f"ogs:deploy:build:{rid}"
        artifact_entity = f"ogs:deploy:artifact:{rid}"
        upsert_ogs_entity(
            conn,
            entity_id=env_entity,
            kind="environment",
            display_name=f"{project}/{env_id}",
            summary=f"Deploy environment {env_id}",
            payload={"project": project, "environment": env_id},
            source_system=SOURCE,
            source_record_id=env_id,
        )
        upsert_ogs_entity(
            conn,
            entity_id=rel_entity,
            kind="release",
            display_name=f"Release {rid}",
            summary=f"{project} → {env_id}",
            payload=release,
            source_system=SOURCE,
            source_record_id=rid,
        )
        upsert_ogs_entity(
            conn,
            entity_id=build_entity,
            kind="build",
            display_name=f"Build {rid}",
            summary=str(release.get("ref") or release.get("digest") or "")[:120],
            payload={"ref": release.get("ref"), "digest": release.get("digest")},
            source_system=SOURCE,
            source_record_id=rid,
        )
        upsert_ogs_entity(
            conn,
            entity_id=artifact_entity,
            kind="artifact",
            display_name=f"Artifact {rid}",
            summary=str(release.get("digest") or "")[:120],
            payload={"digest": release.get("digest"), "project": project},
            source_system=SOURCE,
            source_record_id=rid,
        )
        _upsert_edge(conn, build_entity, artifact_entity, "contains")
        _upsert_edge(conn, rel_entity, artifact_entity, "contains")
        _upsert_edge(conn, rel_entity, env_entity, "deploys_to")
        pl = load_pipeline_for_project(workspace_root, project)
        if pl.get("ok") and isinstance(pl.get("pipeline"), dict):
            mig = pl["pipeline"].get("migration")
            if isinstance(mig, dict) and mig:
                plan_id = f"ogs:deploy:migration_plan:{rid}"
                upsert_ogs_entity(
                    conn,
                    entity_id=plan_id,
                    kind="migration_plan",
                    display_name=f"Migration plan {rid}",
                    summary=str(mig.get("runner") or "")[:120],
                    payload=mig,
                    source_system=SOURCE,
                    source_record_id=rid,
                )
                _upsert_edge(conn, rel_entity, plan_id, "contains")
                for idx, step_name in enumerate(("backup", "restore", "rehearsal_database"), start=1):
                    val = str(mig.get(step_name) or "").strip()
                    if not val:
                        continue
                    step_id = f"ogs:deploy:migration_step:{rid}:{idx}"
                    upsert_ogs_entity(
                        conn,
                        entity_id=step_id,
                        kind="migration_step",
                        display_name=step_name,
                        summary=val[:120],
                        payload={"step": step_name, "command": val},
                        source_system=SOURCE,
                        source_record_id=f"{rid}:{idx}",
                    )
                    _upsert_edge(conn, plan_id, step_id, "contains")
                    _upsert_edge(conn, step_id, env_entity, "migrates")
        for gate in gates_for_environment(pl.get("pipeline") or {}, env_id) if pl.get("ok") else []:
            gid = str(gate.get("id") or "")
            if not gid:
                continue
            gate_entity = f"ogs:deploy:gate:{rid}:{gid}"
            upsert_ogs_entity(
                conn,
                entity_id=gate_entity,
                kind="gate",
                display_name=gid,
                summary=str(gate.get("kind") or ""),
                payload=gate,
                source_system=SOURCE,
                source_record_id=gid,
            )
            _upsert_edge(conn, rel_entity, gate_entity, "gated_by")
        conn.commit()
    finally:
        conn.close()


def sync_gate_graph(workspace_root: Path, evidence: dict[str, Any]) -> None:
    conn = connect(workspace_root)
    if conn is None:
        return
    try:
        rid = str(evidence.get("release_id") or "")
        gate_id = str(evidence.get("gate_id") or "")
        gate_entity = f"ogs:deploy:gate:{rid}:{gate_id}"
        ev_entity = f"ogs:deploy:evidence:{rid}:{gate_id}"
        upsert_ogs_entity(
            conn,
            entity_id=ev_entity,
            kind="evidence",
            display_name=f"Gate evidence {gate_id}",
            summary=str(evidence.get("status") or ""),
            payload=evidence,
            source_system=SOURCE,
            source_record_id=gate_id,
        )
        _upsert_edge(conn, gate_entity, ev_entity, "evidenced_by")
        conn.commit()
    finally:
        conn.close()


def sync_approval_graph(workspace_root: Path, approval: dict[str, Any]) -> None:
    conn = connect(workspace_root)
    if conn is None:
        return
    try:
        rid = str(approval.get("release_id") or "")
        appr_id = f"ogs:deploy:approval:{rid}:{len(approval)}"
        rel_entity = f"ogs:deploy:release:{rid}"
        upsert_ogs_entity(
            conn,
            entity_id=appr_id,
            kind="approval_request",
            display_name=f"Approval {rid}",
            summary=str(approval.get("note") or "")[:120],
            payload=approval,
            source_system=SOURCE,
            source_record_id=rid,
        )
        _upsert_edge(conn, appr_id, rel_entity, "approves")
        conn.commit()
    finally:
        conn.close()


def public_state_payload(workspace_root: Path, *, project: str) -> dict[str, Any]:
    doc = load_state(workspace_root)
    releases = [
        r for r in (doc.get("releases") or {}).values() if isinstance(r, dict) and r.get("project") == project
    ]
    releases.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
    return {
        "ok": True,
        "project": project,
        "releases": releases,
        "gates_evidence": doc.get("gates_evidence") or {},
        "approvals": [a for a in doc.get("approvals") or [] if isinstance(a, dict)],
    }
