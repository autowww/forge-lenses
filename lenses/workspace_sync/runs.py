"""Persist workspace sync runs as YAML under ``.lenses-local/workspace-sync/``."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from lenses.workspace_sync.yaml_io import YamlError, dump_yaml, load_yaml


def sync_root(workspace_root: Path) -> Path:
    return workspace_root / ".lenses-local" / "workspace-sync"


def run_path(workspace_root: Path, run_id: str) -> Path:
    return sync_root(workspace_root) / "runs" / f"{run_id}.yaml"


def plan_path(workspace_root: Path) -> Path:
    return sync_root(workspace_root) / "plan.yaml"


def new_run_id() -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return f"wsync_{stamp}_{uuid.uuid4().hex[:8]}"


def save_plan(workspace_root: Path, plan: dict[str, Any]) -> None:
    dump_yaml(plan_path(workspace_root), plan)


def load_plan(workspace_root: Path) -> dict[str, Any] | None:
    path = plan_path(workspace_root)
    if not path.is_file():
        return None
    data = load_yaml(path)
    return data if isinstance(data, dict) else None


def save_run(workspace_root: Path, run: dict[str, Any]) -> None:
    dump_yaml(run_path(workspace_root, str(run["id"])), run)


def load_run(workspace_root: Path, run_id: str) -> dict[str, Any]:
    path = run_path(workspace_root, run_id)
    if not path.is_file():
        raise YamlError(f"unknown run {run_id}")
    data = load_yaml(path)
    if not isinstance(data, dict):
        raise YamlError(f"invalid run {run_id}")
    return data


def create_run(
    workspace_root: Path,
    plan: dict[str, Any],
    *,
    dry_run: bool,
) -> dict[str, Any]:
    run_id = new_run_id()
    now = datetime.now(timezone.utc).isoformat()
    steps = []
    for step in plan.get("steps") or []:
        steps.append(
            {
                **step,
                "status": step.get("status") if step.get("status") == "skipped" else "pending",
                "started_at": "",
                "finished_at": "",
                "exit_code": None,
                "log_tail": "",
                "checkpoint_id": "",
            }
        )
    run = {
        "id": run_id,
        "campaign_id": plan.get("campaign_id"),
        "title": plan.get("title"),
        "status": "planned",
        "dry_run": dry_run,
        "created_at": now,
        "updated_at": now,
        "current_step": "",
        "percent": 0,
        "fault_code": "",
        "fault_summary": "",
        "rollback_available": False,
        "steps": steps,
        "checkpoints": [],
    }
    save_run(workspace_root, run)
    return run


def refresh_progress(run: dict[str, Any]) -> dict[str, Any]:
    steps = list(run.get("steps") or [])
    runnable = [s for s in steps if s.get("status") != "skipped"]
    done = [
        s
        for s in runnable
        if s.get("status") in {"ok", "failed", "rolled_back", "skipped"}
    ]
    run["percent"] = int(round(100 * len(done) / len(runnable))) if runnable else 100
    current = next((s for s in steps if s.get("status") == "running"), None)
    if current is None:
        current = next((s for s in steps if s.get("status") == "pending"), None)
    run["current_step"] = str((current or {}).get("id") or "")
    run["updated_at"] = datetime.now(timezone.utc).isoformat()
    run["rollback_available"] = any(
        s.get("status") == "ok" and s.get("kind") in {"git", "build", "deploy"}
        for s in steps
    ) or run.get("status") in {"failed", "stopped"}
    return run


def public_run(run: dict[str, Any], workspace_root: Path) -> dict[str, Any]:
    refresh_progress(run)
    log_tail = ""
    current_id = run.get("current_step") or ""
    for step in run.get("steps") or []:
        if step.get("id") == current_id or step.get("status") in {"running", "failed"}:
            log_tail = str(step.get("log_tail") or "")
    actions = []
    status = str(run.get("status") or "")
    if status in {"planned", "running", "waiting_confirm"}:
        actions.append("confirm")
    if status == "failed":
        actions.extend(["retry", "rollback"])
        current = next(
            (s for s in run.get("steps") or [] if s.get("id") == current_id),
            {},
        )
        if current.get("on_fault") == "skip_repo":
            actions.append("skip")
    if run.get("rollback_available") and "rollback" not in actions:
        actions.append("rollback")
    return {
        "ok": True,
        "id": run.get("id"),
        "campaign_id": run.get("campaign_id"),
        "title": run.get("title"),
        "status": run.get("status"),
        "dry_run": bool(run.get("dry_run")),
        "percent": run.get("percent"),
        "current_step": run.get("current_step"),
        "fault_code": run.get("fault_code") or "",
        "fault_summary": run.get("fault_summary") or "",
        "rollback_available": bool(run.get("rollback_available")),
        "actions": actions,
        "steps": [
            {
                "id": s.get("id"),
                "title": s.get("title"),
                "summary": s.get("summary"),
                "kind": s.get("kind"),
                "status": s.get("status"),
                "confirm_required": bool(s.get("confirm_required")),
                "blocked": bool(s.get("blocked")),
                "block_reason": s.get("block_reason") or "",
                "exit_code": s.get("exit_code"),
                "log_tail": s.get("log_tail") or "",
                "checkpoint_id": s.get("checkpoint_id") or "",
            }
            for s in run.get("steps") or []
        ],
        "log_tail": log_tail,
        "workspace_root": str(workspace_root),
    }
