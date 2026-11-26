"""HTTP client for Fleet deploy operations (app deployments, rollouts)."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from lenses.fleet_settings_store import fleet_nodes_for_client


def _req(
    method: str,
    url: str,
    *,
    bearer: str,
    body: dict[str, Any] | None = None,
    timeout_s: float = 60.0,
) -> tuple[int, dict[str, Any]]:
    data = None
    headers = {"Accept": "application/json"}
    if bearer:
        headers["Authorization"] = f"Bearer {bearer}"
    if body is not None:
        raw = json.dumps(body).encode("utf-8")
        data = raw
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            text = resp.read().decode("utf-8", errors="replace")
            code = int(getattr(resp, "status", 200) or 200)
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", errors="replace") if e.fp else ""
        code = int(e.code or 500)
    except urllib.error.URLError as e:
        return 0, {"ok": False, "error": "network", "detail": str(e.reason or e)[:800]}
    try:
        parsed = json.loads(text) if text.strip() else {}
    except json.JSONDecodeError:
        parsed = {"raw": text[:4000]}
    if not isinstance(parsed, dict):
        parsed = {"raw": str(parsed)}
    return code, parsed


def _pick_node(workspace_root: Path) -> tuple[str, str] | None:
    for node in fleet_nodes_for_client(workspace_root):
        if not node.get("enabled", True):
            continue
        base = str(node.get("base_url") or "").strip().rstrip("/")
        if base:
            return base, str(node.get("bearer_token") or "")
    return None


def get_app_deployment(workspace_root: Path, service_id: str) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    sid = str(service_id or "").strip()
    code, body = _req("GET", f"{base}/v1/admin/app-deployments/{sid}", bearer=token, timeout_s=30.0)
    out = dict(body)
    out["ok"] = code < 400 and bool(body.get("ok", code < 400))
    out["http_status"] = code
    out["fleet_base"] = base
    return out


def post_market_studio_rollout(
    workspace_root: Path,
    *,
    overrides: dict[str, Any] | None = None,
    sync: bool = False,
) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    body = dict(overrides or {})
    if sync:
        body["sync"] = True
    code, resp = _req(
        "POST",
        f"{base}/v1/admin/forge-market-studio-rollout",
        bearer=token,
        body=body,
        timeout_s=900.0 if sync else 120.0,
    )
    out = dict(resp)
    out["http_status"] = code
    out["fleet_base"] = base
    if code == 409:
        out["ok"] = False
        out.setdefault("error", "rollout_in_progress")
    else:
        out["ok"] = code < 400 and bool(resp.get("ok", code < 400))
    return out


def read_rollout_log(workspace_root: Path) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    code, body = _req("GET", f"{base}/v1/admin/forge-market-studio-rollout-log", bearer=token, timeout_s=30.0)
    out = dict(body) if isinstance(body, dict) else {"raw": body}
    out["ok"] = code < 400
    out["http_status"] = code
    return out


def submit_infra_flow(
    workspace_root: Path,
    *,
    flow_id: str | None = None,
    flow: dict[str, Any] | None = None,
    inputs: dict[str, Any] | None = None,
    notify_room: str | None = None,
) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    body: dict[str, Any] = {"inputs": dict(inputs or {})}
    if flow_id:
        body["flow_id"] = flow_id
    if flow is not None:
        body["flow"] = flow
    if notify_room:
        body["notify_matrix_room"] = notify_room
    code, resp = _req("POST", f"{base}/v1/flows/submit", bearer=token, body=body, timeout_s=120.0)
    out = dict(resp)
    out["http_status"] = code
    out["fleet_base"] = base
    if code == 409:
        out["ok"] = False
        out.setdefault("error", "rollout_in_progress")
    else:
        out["ok"] = code < 400 and bool(resp.get("ok", code < 400))
    return out


def read_rollout_status(workspace_root: Path, service_id: str) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    sid = str(service_id or "").strip()
    code, body = _req(
        "GET",
        f"{base}/v1/managed-services/{sid}/maintenance-status",
        bearer=token,
        timeout_s=30.0,
    )
    out = dict(body) if isinstance(body, dict) else {"raw": body}
    out["ok"] = code < 400 and bool(body.get("ok", code < 400))
    out["http_status"] = code
    out["service_id"] = sid
    return out


def list_infra_flows(workspace_root: Path) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    code, body = _req("GET", f"{base}/v1/flows", bearer=token, timeout_s=30.0)
    out = dict(body) if isinstance(body, dict) else {"raw": body}
    out["ok"] = code < 400
    out["http_status"] = code
    return out


def get_infra_flow(workspace_root: Path, flow_id: str) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    fid = str(flow_id or "").strip()
    code, body = _req("GET", f"{base}/v1/flows/{fid}", bearer=token, timeout_s=30.0)
    out = dict(body) if isinstance(body, dict) else {"raw": body}
    out["ok"] = code < 400 and bool(body.get("ok", code < 400))
    out["http_status"] = code
    return out


def get_job_status(workspace_root: Path, job_id: str) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    jid = str(job_id or "").strip()
    code, body = _req("GET", f"{base}/v1/jobs/{jid}", bearer=token, timeout_s=30.0)
    out = dict(body) if isinstance(body, dict) else {"raw": body}
    out["ok"] = code < 400
    out["http_status"] = code
    return out


def poll_rollout_log(
    workspace_root: Path,
    *,
    marker: str = "",
    timeout_s: float = 30.0,
    poll_s: float = 1.0,
) -> dict[str, Any]:
    deadline = time.monotonic() + max(1.0, timeout_s)
    last = read_rollout_log(workspace_root)
    while time.monotonic() < deadline:
        log = str(last.get("log") or "")
        if marker and marker not in log and last.get("exists"):
            return last
        if not marker:
            return last
        time.sleep(poll_s)
        last = read_rollout_log(workspace_root)
    return last
