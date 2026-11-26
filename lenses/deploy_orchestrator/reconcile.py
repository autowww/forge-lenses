"""Reconcile desired pipeline state vs Fleet actual deployments."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.pipeline_spec import discover_pipeline_paths, load_pipeline_for_project, parse_pipeline_yaml
from lenses.deploy_orchestrator.state import load_state


def reconcile_project(workspace_root: Path, *, project: str) -> dict[str, Any]:
    pl = load_pipeline_for_project(workspace_root, project)
    if not pl.get("ok"):
        return pl
    pipeline = pl["pipeline"]
    doc = load_state(workspace_root)
    releases = [
        r for r in (doc.get("releases") or {}).values() if isinstance(r, dict) and r.get("project") == project
    ]
    latest_by_env: dict[str, dict[str, Any]] = {}
    for rel in sorted(releases, key=lambda r: str(r.get("updated_at") or ""), reverse=True):
        env = str(rel.get("environment") or "")
        if env and env not in latest_by_env:
            latest_by_env[env] = rel
    environments: list[dict[str, Any]] = []
    drift_items: list[dict[str, Any]] = []
    for env in pipeline.get("environments") or []:
        if not isinstance(env, dict):
            continue
        env_id = str(env.get("id") or "")
        desired_digest = str((latest_by_env.get(env_id) or {}).get("digest") or "")
        service_id = str(env.get("container_service_id") or "")
        actual = fleet_deploy_client.get_app_deployment(workspace_root, service_id)
        actual_digest = str(actual.get("digest") or "")
        schema_desired = _schema_head_from_pipeline(pipeline)
        schema_actual = str(actual.get("schema_head") or (actual.get("health") or {}).get("schema_head") or "")
        digest_match = bool(desired_digest and actual_digest and _digests_equal(desired_digest, actual_digest))
        schema_match = bool(schema_desired and schema_actual and schema_desired == schema_actual)
        row = {
            "environment": env_id,
            "desired_digest": desired_digest,
            "actual_digest": actual_digest,
            "digest_match": digest_match,
            "schema_head_desired": schema_desired,
            "schema_head_actual": schema_actual,
            "schema_match": schema_match,
            "fleet": actual,
        }
        environments.append(row)
        if desired_digest and actual_digest and not digest_match:
            drift_items.append({"kind": "digest", "environment": env_id, **row})
        if schema_desired and schema_actual and not schema_match:
            drift_items.append({"kind": "schema_head", "environment": env_id, **row})
    return {
        "ok": True,
        "project": project,
        "environments": environments,
        "drift": drift_items,
        "three_way_schema": _three_way_schema_drift(workspace_root, project, pipeline),
    }


def _digests_equal(a: str, b: str) -> bool:
    return a == b or a.endswith(b) or b.endswith(a)


def _schema_head_from_pipeline(pipeline: dict[str, Any]) -> str:
    mig = pipeline.get("migration")
    if isinstance(mig, dict):
        return str(mig.get("schema_head") or mig.get("runner") or "head")
    return "head"


def _three_way_schema_drift(workspace_root: Path, project: str, pipeline: dict[str, Any]) -> dict[str, Any]:
    """Compare pipeline descriptor, Lenses state, and Fleet-reported schema head."""
    paths = discover_pipeline_paths(workspace_root)
    path = paths.get(project)
    file_head = "head"
    if path and path.is_file():
        try:
            raw = parse_pipeline_yaml(path)
            file_head = _schema_head_from_pipeline(raw)
        except (OSError, ValueError):
            file_head = "unknown"
    state_head = _schema_head_from_pipeline(pipeline)
    fleet_heads: dict[str, str] = {}
    for env in pipeline.get("environments") or []:
        if not isinstance(env, dict):
            continue
        env_id = str(env.get("id") or "")
        dep = fleet_deploy_client.get_app_deployment(workspace_root, str(env.get("container_service_id") or ""))
        fleet_heads[env_id] = str(dep.get("schema_head") or (dep.get("health") or {}).get("schema_head") or "")
    aligned = all(h in ("", state_head, file_head) or h == state_head for h in fleet_heads.values())
    return {
        "pipeline_file": file_head,
        "lenses_state": state_head,
        "fleet_by_environment": fleet_heads,
        "aligned": aligned,
    }
