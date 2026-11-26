"""HTTP handlers for ``/api/environments/*``."""

from __future__ import annotations

import urllib.parse
from pathlib import Path
from typing import Any, Callable

from lenses.environments import fleet_client
from lenses.environments.feature_flag import experimental_environments_enabled

SendJson = Callable[[int, dict[str, Any]], None]


def _disabled() -> dict[str, Any]:
    return {"ok": False, "feature_disabled": True}


def handle_environments_get(
    *,
    workspace_root: Path,
    path: str,
    send_json: SendJson,
    query: str = "",
) -> bool:
    """``path`` is the request path; ``query`` is its query string.

    The server routes on a path without its query, so the query has to arrive separately.
    A query still attached to ``path`` is honoured for callers that pass the raw target.
    """
    parsed = urllib.parse.urlparse(path)
    p = parsed.path.rstrip("/") or "/"
    if not p.startswith("/api/environments"):
        return False
    if p == "/api/environments/enabled":
        send_json(200, {"ok": True, "enabled": experimental_environments_enabled()})
        return True
    if not experimental_environments_enabled():
        send_json(200, _disabled())
        return True
    qs = urllib.parse.parse_qs(query or parsed.query)
    app = (qs.get("app") or [None])[0]
    if p == "/api/environments/log":
        send_json(200, fleet_client.provision_log(workspace_root))
        return True
    if p == "/api/environments/templates":
        send_json(200, fleet_client.list_templates(workspace_root, app=app))
        return True
    if p == "/api/environments":
        send_json(200, fleet_client.list_environments(workspace_root, app=app))
        return True
    if p == "/api/environments/telemetry":
        send_json(200, fleet_client.environment_telemetry(workspace_root))
        return True
    if p.endswith("/versions"):
        env_id = p[: -len("/versions")].split("/")[-1]
        send_json(200, fleet_client.list_environment_versions(workspace_root, env_id))
        return True
    if p.startswith("/api/environments/"):
        env_id = p[len("/api/environments/") :].strip("/")
        if env_id and "/" not in env_id:
            send_json(200, fleet_client.get_environment(workspace_root, env_id))
            return True
    send_json(404, {"ok": False, "error": "not_found"})
    return True


def handle_environments_post(
    *,
    workspace_root: Path,
    post_path: str,
    body: dict[str, Any],
    send_json: SendJson,
    may_run_actions: Callable[[str], bool],
    client_ip: str,
) -> bool:
    p = post_path.rstrip("/") or "/"
    if not p.startswith("/api/environments"):
        return False
    if not experimental_environments_enabled():
        send_json(200, _disabled())
        return True
    if not may_run_actions(client_ip):
        send_json(403, {"ok": False, "error": "allowed_from_loopback_or_lenses_allow_actions"})
        return True
    if p == "/api/environments":
        send_json(200, fleet_client.provision_environment(workspace_root, body))
        return True
    if p.endswith("/replicate"):
        env_id = p[: -len("/replicate")].split("/")[-1]
        send_json(200, fleet_client.replicate_environment(workspace_root, env_id, body))
        return True
    if p.endswith("/start"):
        env_id = p[: -len("/start")].split("/")[-1]
        send_json(200, fleet_client.start_environment(workspace_root, env_id))
        return True
    if p.endswith("/stop"):
        env_id = p[: -len("/stop")].split("/")[-1]
        send_json(200, fleet_client.stop_environment(workspace_root, env_id))
        return True
    if p.endswith("/rollback"):
        env_id = p[: -len("/rollback")].split("/")[-1]
        target_version = str(body.get("target_version") or "").strip()
        out = fleet_client.rollback_environment(workspace_root, env_id, target_version=target_version)
        if out.get("error") == "rollout_in_progress":
            code = 409
        elif out.get("ok"):
            code = 200
        else:
            code = int(out.get("http_status") or 400)
        send_json(code, out)
        return True
    send_json(404, {"ok": False, "error": "not_found"})
    return True


def handle_environments_delete(
    *,
    workspace_root: Path,
    path: str,
    send_json: SendJson,
    may_run_actions: Callable[[str], bool],
    client_ip: str,
) -> bool:
    p = path.rstrip("/") or "/"
    if not p.startswith("/api/environments/"):
        return False
    if not experimental_environments_enabled():
        send_json(200, _disabled())
        return True
    if not may_run_actions(client_ip):
        send_json(403, {"ok": False, "error": "allowed_from_loopback_or_lenses_allow_actions"})
        return True
    parsed = urllib.parse.urlparse(path)
    qs = urllib.parse.parse_qs(parsed.query)
    purge = (qs.get("purge_volumes") or ["0"])[0].strip().lower() in ("1", "true", "yes")
    env_id = p[len("/api/environments/") :].strip("/")
    if not env_id or "/" in env_id:
        send_json(404, {"ok": False, "error": "not_found"})
        return True
    send_json(200, fleet_client.delete_environment(workspace_root, env_id, purge_volumes=purge))
    return True
