"""Preflight and error helpers for Fleet rollout concurrency."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.locks import acquire_lock, release_lock, sweep_stale_lock
from lenses.deploy_orchestrator.pipeline_spec import environment_by_id


def service_id_for_pipeline_env(pipeline: dict[str, Any], env_id: str) -> str:
    row = environment_by_id(pipeline, env_id)
    if row is None:
        return ""
    return str(row.get("container_service_id") or "")


def preflight_rollout(workspace_root: Path, service_id: str) -> dict[str, Any]:
    sid = str(service_id or "").strip()
    if not sid:
        return {"ok": False, "error": "service_id_required"}
    status = fleet_deploy_client.read_rollout_status(workspace_root, sid)
    if not status.get("ok"):
        return status
    if bool(status.get("maintenance")):
        return {
            "ok": False,
            "error": "rollout_in_progress",
            "service_id": sid,
            "maintenance": True,
            "maintenance_status": status,
            "retry_after_sec": 30,
        }
    return {"ok": True, "service_id": sid, "maintenance_status": status}


def fleet_conflict_response(rollout: dict[str, Any]) -> dict[str, Any] | None:
    if int(rollout.get("http_status") or 0) == 409 or rollout.get("error") == "rollout_in_progress":
        return {
            "ok": False,
            "error": "rollout_in_progress",
            "service_id": rollout.get("service_id"),
            "active_job_id": rollout.get("active_job_id") or rollout.get("job_id"),
            "retry_after_sec": rollout.get("retry_after_sec", 30),
            "rollout": rollout,
        }
    return None


def prepare_environment_lock(
    workspace_root: Path,
    *,
    environment: str,
    release_id: str,
    service_id: str | None = None,
) -> tuple[bool, dict[str, Any] | None]:
    sweep_stale_lock(workspace_root, environment)
    return acquire_lock(
        workspace_root,
        environment=environment,
        release_id=release_id,
        service_id=service_id,
    )


def abort_lock_on_fleet_error(
    workspace_root: Path,
    *,
    environment: str,
    release_id: str,
    rollout: dict[str, Any],
) -> dict[str, Any] | None:
    conflict = fleet_conflict_response(rollout)
    if conflict is not None:
        release_lock(workspace_root, environment=environment, release_id=release_id)
        return conflict
    if not rollout.get("ok"):
        release_lock(workspace_root, environment=environment, release_id=release_id)
    return None
