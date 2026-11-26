"""Promotion between environments with gate re-verification."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.audit import append_audit
from lenses.deploy_orchestrator.gates import in_freeze_window, required_gates_passed, run_gates_for_release
from lenses.deploy_orchestrator.locks import release_lock, set_lock_job_id
from lenses.deploy_orchestrator.pipeline_spec import environment_by_id, load_pipeline_for_project
from lenses.deploy_orchestrator.rollout_guard import (
    abort_lock_on_fleet_error,
    preflight_rollout,
    prepare_environment_lock,
    service_id_for_pipeline_env,
)
from lenses.deploy_orchestrator.state import create_release, get_release, load_state, record_approval, update_release


def promote_release(
    workspace_root: Path,
    *,
    release_id: str,
    from_env: str,
    to_env: str,
    confirm_human_approval: bool,
) -> dict[str, Any]:
    if not confirm_human_approval:
        return {
            "ok": False,
            "error": "confirm_human_approval_required",
            "detail": "PROD promotion requires explicit human confirmation.",
        }
    doc = load_state(workspace_root)
    release = get_release(doc, release_id)
    if release is None:
        return {"ok": False, "error": "release_not_found"}
    project = str(release.get("project") or "")
    if str(release.get("environment") or "") != str(from_env):
        return {"ok": False, "error": "from_environment_mismatch", "expected": release.get("environment")}
    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return pl
    pipeline = pl["pipeline"]
    target = environment_by_id(pipeline, to_env)
    if target is None:
        return {"ok": False, "error": "target_environment_not_found", "to": to_env}
    frozen, reason = in_freeze_window(target)
    if frozen:
        return {"ok": False, "error": "freeze_window_active", "detail": reason}
    digest = str(release.get("digest") or "")
    gates_ok, failures = required_gates_passed(
        workspace_root,
        project=project,
        environment=str(from_env),
        release_id=release_id,
        digest=digest,
    )
    if not gates_ok:
        return {"ok": False, "error": "gates_not_passed", "failed_gates": failures}
    run_gates_for_release(workspace_root, project=project, release_id=release_id)
    promoted = create_release(
        workspace_root,
        project=project,
        environment=to_env,
        digest=digest,
        ref=str(release.get("ref") or ""),
    )
    service_id = service_id_for_pipeline_env(pipeline, to_env)
    ok_lock, holder = prepare_environment_lock(
        workspace_root,
        environment=to_env,
        release_id=promoted["id"],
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
            release_lock(workspace_root, environment=to_env, release_id=promoted["id"])
            return blocked
    artifact_repo = str((pipeline.get("artifact") or {}).get("repository") or "forge-market-app")
    image = f"{artifact_repo}:{digest[:12]}" if digest else ""
    overrides: dict[str, Any] = {
        "forge_market_skip_build": "1",
        "forge_market_env": to_env,
        "forge_market_studio_host_port": str(target.get("host_port") or ""),
        "forge_market_studio_root": str(target.get("compose_root") or ""),
    }
    if image:
        overrides["forge_market_app_image"] = image
    rollout = fleet_deploy_client.post_market_studio_rollout(workspace_root, overrides=overrides, sync=False)
    conflict = abort_lock_on_fleet_error(
        workspace_root,
        environment=to_env,
        release_id=promoted["id"],
        rollout=rollout,
    )
    if conflict is not None:
        return conflict
    job_id = str(rollout.get("job_id") or rollout.get("id") or "")
    if job_id:
        set_lock_job_id(
            workspace_root,
            environment=to_env,
            release_id=promoted["id"],
            job_id=job_id,
        )
    update_release(
        workspace_root,
        promoted["id"],
        status="promoting" if rollout.get("ok") else "promote_failed",
        promoted_from=release_id,
        fleet_rollout=rollout,
        job_id=job_id,
    )
    record_approval(workspace_root, release_id=release_id, note=f"promote:{from_env}->{to_env}")
    append_audit(
        workspace_root,
        "promote",
        payload={
            "from_release": release_id,
            "to_release": promoted["id"],
            "from": from_env,
            "to": to_env,
            "digest": digest,
            "rollout_ok": rollout.get("ok"),
            "job_id": job_id,
        },
    )
    return {
        "ok": rollout.get("ok", False),
        "release_id": promoted["id"],
        "source_release_id": release_id,
        "job_id": job_id,
        "rollout": rollout,
    }
