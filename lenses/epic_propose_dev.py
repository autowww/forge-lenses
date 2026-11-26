"""Propose DEV promotion from Epic Verify column."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator.feature_flag import experimental_deploy_orchestration_enabled
from lenses.deploy_orchestrator.pipeline_spec import environment_by_id, load_pipeline_for_project
from lenses.deploy_orchestrator.promote import promote_release
from lenses.deploy_orchestrator.state import load_state, update_release


def _dev_target_env(pipeline: dict[str, Any]) -> str | None:
    envs = [e for e in (pipeline.get("environments") or []) if isinstance(e, dict)]
    for preferred in ("dev", "DEV"):
        if environment_by_id(pipeline, preferred):
            return preferred
    if not envs:
        return None
    ranked = sorted(envs, key=lambda e: int(e.get("rank") or 999))
    for row in ranked:
        eid = str(row.get("id") or "")
        if eid and eid.lower() != "prod":
            return eid
    return str(ranked[0].get("id") or "") or None


def _from_env_for_target(pipeline: dict[str, Any], target_env: str) -> str | None:
    target = environment_by_id(pipeline, target_env)
    if target is None:
        return None
    target_rank = int(target.get("rank") or 999)
    envs = [e for e in (pipeline.get("environments") or []) if isinstance(e, dict)]
    lower = [e for e in envs if int(e.get("rank") or 999) < target_rank]
    if lower:
        lower.sort(key=lambda e: int(e.get("rank") or 0), reverse=True)
        return str(lower[0].get("id") or "")
    return None


def _latest_release_in_env(doc: dict[str, Any], *, project: str, environment: str) -> dict[str, Any] | None:
    releases = doc.get("releases") or {}
    best: dict[str, Any] | None = None
    best_ts = ""
    for rel in releases.values():
        if not isinstance(rel, dict):
            continue
        if str(rel.get("project") or "") != project:
            continue
        if str(rel.get("environment") or "") != environment:
            continue
        ts = str(rel.get("updated_at") or rel.get("created_at") or "")
        if ts >= best_ts:
            best_ts = ts
            best = rel
    return best


def propose_dev_for_epic(
    workspace_root: Path,
    *,
    repo_hint: str,
    epic_id: str,
    confirm_human_approval: bool,
) -> dict[str, Any]:
    """Promote the latest eligible release to DEV (or first non-prod env)."""
    if not experimental_deploy_orchestration_enabled():
        return {
            "ok": False,
            "error": "feature_disabled",
            "detail": "Set LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=1 on the Lenses host.",
        }
    if not confirm_human_approval:
        return {"ok": False, "error": "confirm_human_approval_required"}

    project = (repo_hint or "").strip()
    if not project:
        return {"ok": False, "error": "repo_required"}

    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return pl

    pipeline = pl["pipeline"]
    to_env = _dev_target_env(pipeline)
    if not to_env:
        return {"ok": False, "error": "dev_environment_not_found"}

    from_env = _from_env_for_target(pipeline, to_env)
    doc = load_state(workspace_root)
    release = None
    if from_env:
        release = _latest_release_in_env(doc, project=project, environment=from_env)
        if release is None:
            return {
                "ok": False,
                "error": "release_not_found",
                "detail": f"No release in environment {from_env} to promote to {to_env}.",
                "from_env": from_env,
                "to_env": to_env,
            }
        release_id = str(release.get("id") or "")
        if release_id:
            update_release(workspace_root, release_id, epic_id=epic_id.strip().upper())
        return promote_release(
            workspace_root,
            release_id=release_id,
            from_env=from_env,
            to_env=to_env,
            confirm_human_approval=True,
        )

    release = _latest_release_in_env(doc, project=project, environment=to_env)
    if release is None:
        return {
            "ok": False,
            "error": "release_not_found",
            "detail": (
                f"No release in {to_env}. Run deploy from Delivery pipeline first, "
                "then Propose DEV from Verify."
            ),
            "to_env": to_env,
            "epic_id": epic_id.strip().upper(),
        }

    promotes_to = str((environment_by_id(pipeline, to_env) or {}).get("promotes_to") or "")
    if not promotes_to:
        return {
            "ok": False,
            "error": "no_promotion_target",
            "detail": f"Environment {to_env} has no promotes_to target.",
        }
    release_id = str(release.get("id") or "")
    if release_id:
        update_release(workspace_root, release_id, epic_id=epic_id.strip().upper())
    return promote_release(
        workspace_root,
        release_id=release_id,
        from_env=to_env,
        to_env=promotes_to,
        confirm_human_approval=True,
    )
