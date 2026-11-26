"""Fleet HTTP client for environment provisioning."""

from __future__ import annotations

import json
import urllib.parse
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator.fleet_deploy_client import _pick_node, _req


def _fleet_call(
    workspace_root: Path,
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    timeout_s: float = 120.0,
) -> dict[str, Any]:
    picked = _pick_node(workspace_root)
    if picked is None:
        return {"ok": False, "error": "fleet_not_configured"}
    base, token = picked
    code, resp = _req(method, f"{base}{path}", bearer=token, body=body, timeout_s=timeout_s)
    out = dict(resp) if isinstance(resp, dict) else {"raw": resp}
    out["http_status"] = code
    if code == 409:
        out["ok"] = False
        out.setdefault("error", "rollout_in_progress")
    else:
        out["ok"] = code < 400 and bool(resp.get("ok", code < 400))
    out["fleet_base"] = base
    return out


def list_environments(workspace_root: Path, *, app: str | None = None) -> dict[str, Any]:
    q = f"?app={urllib.parse.quote(app)}" if app else ""
    return _fleet_call(workspace_root, "GET", f"/v1/environments{q}")


def environment_telemetry(workspace_root: Path) -> dict[str, Any]:
    return _fleet_call(workspace_root, "GET", "/v1/environments/telemetry", timeout_s=45.0)


def list_templates(workspace_root: Path, *, app: str | None = None) -> dict[str, Any]:
    q = f"?app={urllib.parse.quote(app)}" if app else ""
    return _fleet_call(workspace_root, "GET", f"/v1/environments/templates{q}")


def get_environment(workspace_root: Path, env_id: str) -> dict[str, Any]:
    return _fleet_call(workspace_root, "GET", f"/v1/environments/{env_id}")


def provision_log(workspace_root: Path) -> dict[str, Any]:
    return _fleet_call(workspace_root, "GET", "/v1/environments/provision-log", timeout_s=30.0)


def provision_environment(workspace_root: Path, body: dict[str, Any]) -> dict[str, Any]:
    payload = {
        "app": body.get("app") or body.get("app_id"),
        "env_id": body.get("env_id") or body.get("env"),
        "template_id": body.get("template_id"),
        "seed": body.get("seed") or "clean",
        "replicate_from": body.get("replicate_from") or body.get("from"),
        "ports": body.get("ports"),
    }
    return _fleet_call(workspace_root, "POST", "/v1/environments", body=payload, timeout_s=60.0)


def replicate_environment(workspace_root: Path, env_id: str, body: dict[str, Any]) -> dict[str, Any]:
    return _fleet_call(
        workspace_root,
        "POST",
        f"/v1/environments/{env_id}/replicate",
        body={
            "from": body.get("from") or body.get("replicate_from"),
            "stop_source": body.get("stop_source", True),
            "restart_source": body.get("restart_source", True),
        },
        timeout_s=60.0,
    )


def start_environment(workspace_root: Path, env_id: str) -> dict[str, Any]:
    return _fleet_call(workspace_root, "POST", f"/v1/environments/{env_id}/start", body={})


def stop_environment(workspace_root: Path, env_id: str) -> dict[str, Any]:
    return _fleet_call(workspace_root, "POST", f"/v1/environments/{env_id}/stop", body={})


def delete_environment(workspace_root: Path, env_id: str, *, purge_volumes: bool = False) -> dict[str, Any]:
    q = "?purge_volumes=1" if purge_volumes else ""
    return _fleet_call(workspace_root, "DELETE", f"/v1/environments/{env_id}{q}")


def list_environment_versions(workspace_root: Path, env_id: str) -> dict[str, Any]:
    return _fleet_call(workspace_root, "GET", f"/v1/environments/{env_id}/versions", timeout_s=30.0)


def rollback_environment(
    workspace_root: Path,
    env_id: str,
    *,
    target_version: str,
) -> dict[str, Any]:
    return _fleet_call(
        workspace_root,
        "POST",
        f"/v1/environments/{env_id}/rollback",
        body={"target_version": target_version},
        timeout_s=120.0,
    )
