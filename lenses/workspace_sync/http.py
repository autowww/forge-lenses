"""HTTP helpers for workspace sync APIs."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs

from lenses.git_actions import client_may_run_git_actions
from lenses.workspace_sync.catalog import load_catalog, public_catalog
from lenses.workspace_sync.executor import advance_run, rollback_run
from lenses.workspace_sync.planner import build_plan
from lenses.workspace_sync.runs import create_run, load_plan, load_run, public_run, save_plan
from lenses.workspace_sync.scan import scan_workspace_sync
from lenses.workspace_sync.yaml_io import YamlError


def _read_json(handler: Any) -> dict[str, Any]:
    length = int(handler.headers.get("Content-Length") or 0)
    if length <= 0:
        return {}
    raw = handler.rfile.read(min(length, 1_000_000))
    if not raw:
        return {}
    data = json.loads(raw.decode("utf-8"))
    return data if isinstance(data, dict) else {}


def handle_get(
    handler: Any,
    *,
    path: str,
    query: str,
    lenses_repo_root: Path,
    workspace_root: Path,
) -> bool:
    if not path.startswith("/api/workspace-sync"):
        return False
    try:
        catalog = load_catalog(lenses_repo_root, workspace_root)
    except YamlError as exc:
        handler._send_json(400, {"ok": False, "error": "schema_invalid", "fault_summary": str(exc)})
        return True
    qs = parse_qs(query or "")
    if path == "/api/workspace-sync/catalog":
        handler._send_json(200, public_catalog(catalog))
        return True
    if path == "/api/workspace-sync/scan":
        fetch_vals = qs.get("fetch", [])
        fetch = bool(fetch_vals) and str(fetch_vals[0]).lower() in {"1", "true", "yes"}
        payload = scan_workspace_sync(
            workspace_root,
            fetch=fetch,
            park_repos=list(catalog.get("park_repos") or []),
        )
        handler._send_json(200, payload)
        return True
    if path == "/api/workspace-sync/plan":
        plan = load_plan(workspace_root)
        if plan is None:
            scan = scan_workspace_sync(
                workspace_root, park_repos=list(catalog.get("park_repos") or [])
            )
            plan = build_plan(catalog, scan)
        handler._send_json(200, plan)
        return True
    if path.startswith("/api/workspace-sync/runs/"):
        run_id = path[len("/api/workspace-sync/runs/") :].strip("/")
        if not run_id or "/" in run_id:
            handler._send_json(400, {"ok": False, "error": "bad_run_id"})
            return True
        try:
            run = load_run(workspace_root, run_id)
        except YamlError:
            handler._send_json(404, {"ok": False, "error": "not_found"})
            return True
        handler._send_json(200, public_run(run, workspace_root))
        return True
    handler._send_json(404, {"ok": False, "error": "not_found"})
    return True


def handle_post(
    handler: Any,
    *,
    path: str,
    client_ip: str,
    lenses_repo_root: Path,
    workspace_root: Path,
) -> bool:
    if not path.startswith("/api/workspace-sync"):
        return False
    if not client_may_run_git_actions(client_ip):
        handler._send_json(
            403,
            {
                "ok": False,
                "error": "Git actions allowed from loopback only, or set LENSES_ALLOW_GIT_ACTIONS=1",
            },
        )
        return True
    try:
        catalog = load_catalog(lenses_repo_root, workspace_root)
        body = _read_json(handler)
    except (YamlError, json.JSONDecodeError) as exc:
        handler._send_json(400, {"ok": False, "error": "schema_invalid", "fault_summary": str(exc)})
        return True
    if path == "/api/workspace-sync/plan":
        scan = scan_workspace_sync(
            workspace_root, park_repos=list(catalog.get("park_repos") or [])
        )
        campaign_id = str(body.get("campaign_id") or "workspace-cleanup")
        plan = build_plan(catalog, scan, campaign_id=campaign_id)
        if body.get("park_repos"):
            catalog["park_repos"] = [str(x) for x in body["park_repos"]]
        save_plan(workspace_root, plan)
        handler._send_json(200 if plan.get("ok") else 400, plan)
        return True
    if path == "/api/workspace-sync/runs":
        scan = scan_workspace_sync(
            workspace_root, park_repos=list(catalog.get("park_repos") or [])
        )
        campaign_id = str(body.get("campaign_id") or "workspace-cleanup")
        plan = build_plan(catalog, scan, campaign_id=campaign_id)
        save_plan(workspace_root, plan)
        run = create_run(workspace_root, plan, dry_run=bool(body.get("dry_run", True)))
        handler._send_json(200, public_run(run, workspace_root))
        return True
    if path.startswith("/api/workspace-sync/runs/") and path.endswith("/step"):
        run_id = path[len("/api/workspace-sync/runs/") : -len("/step")].strip("/")
        try:
            run = load_run(workspace_root, run_id)
        except YamlError:
            handler._send_json(404, {"ok": False, "error": "not_found"})
            return True
        run = advance_run(
            lenses_repo_root=lenses_repo_root,
            workspace_root=workspace_root,
            run=run,
            confirm=bool(body.get("confirm")),
            dry_run=body.get("dry_run") if "dry_run" in body else None,
        )
        handler._send_json(200, public_run(run, workspace_root))
        return True
    if path.startswith("/api/workspace-sync/runs/") and path.endswith("/rollback"):
        run_id = path[len("/api/workspace-sync/runs/") : -len("/rollback")].strip("/")
        try:
            run = load_run(workspace_root, run_id)
        except YamlError:
            handler._send_json(404, {"ok": False, "error": "not_found"})
            return True
        if not body.get("confirm"):
            handler._send_json(400, {"ok": False, "error": "confirm_required"})
            return True
        run = rollback_run(
            lenses_repo_root=lenses_repo_root,
            workspace_root=workspace_root,
            run=run,
            confirm=True,
        )
        handler._send_json(200, public_run(run, workspace_root))
        return True
    handler._send_json(404, {"ok": False, "error": "not_found"})
    return True
