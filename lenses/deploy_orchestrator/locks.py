"""Per-environment deploy locks under ``.lenses-local/``."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

_TERMINAL_JOB_STATUSES = frozenset({"completed", "failed", "cancelled"})


def _lock_path(workspace_root: Path, environment: str) -> Path:
    env = str(environment or "").strip().lower().replace("/", "_")
    if not env:
        raise ValueError("environment_required")
    local = workspace_root.resolve() / ".lenses-local"
    local.mkdir(parents=True, exist_ok=True)
    return local / f"deploy-lock-{env}.json"


def read_lock(workspace_root: Path, environment: str) -> dict[str, Any] | None:
    p = _lock_path(workspace_root, environment)
    if not p.is_file():
        return None
    try:
        doc = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return doc if isinstance(doc, dict) else None


def acquire_lock(
    workspace_root: Path,
    *,
    environment: str,
    release_id: str,
    holder: str = "deploy_orchestrator",
    job_id: str | None = None,
    service_id: str | None = None,
) -> tuple[bool, dict[str, Any] | None]:
    p = _lock_path(workspace_root, environment)
    existing = read_lock(workspace_root, environment)
    if existing and str(existing.get("release_id") or "") != str(release_id):
        return False, existing
    doc = {
        "environment": environment,
        "release_id": release_id,
        "holder": holder,
        "pid": os.getpid(),
        "acquired_at": datetime.now(timezone.utc).isoformat(),
    }
    if job_id:
        doc["job_id"] = str(job_id)
    if service_id:
        doc["service_id"] = str(service_id)
    p.write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    return True, doc


def set_lock_job_id(
    workspace_root: Path,
    *,
    environment: str,
    release_id: str,
    job_id: str,
) -> None:
    existing = read_lock(workspace_root, environment)
    if existing is None or str(existing.get("release_id") or "") != str(release_id):
        return
    existing = dict(existing)
    existing["job_id"] = str(job_id)
    p = _lock_path(workspace_root, environment)
    p.write_text(json.dumps(existing, indent=2) + "\n", encoding="utf-8")


def release_lock(workspace_root: Path, *, environment: str, release_id: str) -> None:
    existing = read_lock(workspace_root, environment)
    if existing and str(existing.get("release_id") or "") != str(release_id):
        return
    p = _lock_path(workspace_root, environment)
    if p.is_file():
        p.unlink(missing_ok=True)


def sweep_stale_lock(
    workspace_root: Path,
    environment: str,
    *,
    job_status_fn: Callable[[str], dict[str, Any]] | None = None,
) -> bool:
    """Release lock when its Fleet job has reached a terminal state. Returns True if released."""
    existing = read_lock(workspace_root, environment)
    if not existing:
        return False
    job_id = str(existing.get("job_id") or "").strip()
    if job_status_fn is None:
        from lenses.deploy_orchestrator import fleet_deploy_client

        job_status_fn = lambda jid: fleet_deploy_client.get_job_status(workspace_root, jid)
    if job_id:
        status_row = job_status_fn(job_id)
        status = str(status_row.get("status") or "").strip().lower()
        if status and status in _TERMINAL_JOB_STATUSES:
            release_lock(
                workspace_root,
                environment=environment,
                release_id=str(existing.get("release_id") or ""),
            )
            return True
        return False
    service_id = str(existing.get("service_id") or "").strip()
    if service_id:
        from lenses.deploy_orchestrator import fleet_deploy_client

        maint = fleet_deploy_client.read_rollout_status(workspace_root, service_id)
        if maint.get("ok") and not bool(maint.get("maintenance")):
            release_lock(
                workspace_root,
                environment=environment,
                release_id=str(existing.get("release_id") or ""),
            )
            return True
    return False
