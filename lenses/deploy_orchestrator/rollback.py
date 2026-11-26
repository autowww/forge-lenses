"""Tiered rollback dispatch for deploy orchestration."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.audit import append_audit
from lenses.deploy_orchestrator.locks import release_lock, set_lock_job_id
from lenses.deploy_orchestrator.pipeline_spec import environment_by_id, load_pipeline_for_project
from lenses.deploy_orchestrator.rollout_guard import (
    abort_lock_on_fleet_error,
    preflight_rollout,
    prepare_environment_lock,
    service_id_for_pipeline_env,
)
from lenses.deploy_orchestrator.state import create_release, get_release, load_state, save_state, update_release


ROLLBACK_TIERS = ("T0_compose_down", "T1_previous_digest", "T2_restore_backup")


def rollback_release(
    workspace_root: Path,
    *,
    release_id: str,
    tier_ack: str | None = None,
) -> dict[str, Any]:
    doc = load_state(workspace_root)
    release = get_release(doc, release_id)
    if release is None:
        return {"ok": False, "error": "release_not_found"}
    tier = str(tier_ack or ROLLBACK_TIERS[1])
    if tier not in ROLLBACK_TIERS:
        return {"ok": False, "error": "invalid_tier", "allowed": list(ROLLBACK_TIERS)}
    project = str(release.get("project") or "")
    env_id = str(release.get("environment") or "")
    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return pl
    env = environment_by_id(pl["pipeline"], env_id)
    if env is None:
        return {"ok": False, "error": "environment_not_found"}
    result: dict[str, Any]
    if tier == "T0_compose_down":
        result = {"ok": True, "action": "compose_down", "note": "operator_must_run_compose_down"}
    elif tier == "T1_previous_digest":
        rollback_release_row = create_release(
            workspace_root,
            project=project,
            environment=env_id,
            digest=str(release.get("digest") or ""),
            ref=str(release.get("ref") or ""),
        )
        service_id = service_id_for_pipeline_env(pl["pipeline"], env_id)
        ok_lock, holder = prepare_environment_lock(
            workspace_root,
            environment=env_id,
            release_id=rollback_release_row["id"],
            service_id=service_id or None,
        )
        if not ok_lock:
            return {
                "ok": False,
                "error": "deploy_lock_held",
                "holder": holder,
                "active_job_id": str((holder or {}).get("job_id") or "") or None,
            }
        if service_id:
            blocked = preflight_rollout(workspace_root, service_id)
            if not blocked.get("ok") and blocked.get("error") == "rollout_in_progress":
                release_lock(workspace_root, environment=env_id, release_id=rollback_release_row["id"])
                return blocked
        target_version = str(release.get("previous_version_id") or release.get("previous_digest") or "")
        result = fleet_deploy_client.submit_infra_flow(
            workspace_root,
            flow_id="market-studio-rollback",
            inputs={
                "environment": env_id,
                "target_version": target_version,
                "tier": tier,
            },
        )
        conflict = abort_lock_on_fleet_error(
            workspace_root,
            environment=env_id,
            release_id=rollback_release_row["id"],
            rollout=result,
        )
        if conflict is not None:
            return conflict
        job_id = str(result.get("job_id") or result.get("id") or "")
        if job_id:
            set_lock_job_id(
                workspace_root,
                environment=env_id,
                release_id=rollback_release_row["id"],
                job_id=job_id,
            )
        result["job_id"] = job_id
    else:
        mig = pl["pipeline"].get("migration") if isinstance(pl["pipeline"].get("migration"), dict) else {}
        restore = str(mig.get("restore") or "")
        result = {"ok": bool(restore), "action": "restore_backup", "restore_script": restore}
    update_release(workspace_root, release_id, status="rolled_back", rollback_tier=tier, rollback_result=result)
    doc = load_state(workspace_root)
    doc.setdefault("rollbacks", []).append(
        {"release_id": release_id, "tier": tier, "result": result, "project": project, "environment": env_id}
    )
    save_state(workspace_root, doc)
    append_audit(workspace_root, "rollback", payload={"release_id": release_id, "tier": tier, "result": result})
    return {"ok": bool(result.get("ok", True)), "tier": tier, "result": result, "job_id": result.get("job_id")}
