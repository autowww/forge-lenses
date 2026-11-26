"""Forge Studio Dock docklet manifest and feeds for Forge Lenses."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Callable

from lenses.deploy_orchestrator import fleet_deploy_client
from lenses.deploy_orchestrator.locks import read_lock
from lenses.deploy_orchestrator.pipeline_spec import discover_pipelines, parse_pipeline_yaml
from lenses.deploy_orchestrator.rollout_guard import service_id_for_pipeline_env


def build_manifest() -> dict[str, Any]:
    return {
        "schema": "forge.studio_docklet.v1",
        "id": "lenses",
        "label": "Lenses",
        "catalog_id": "lenses",
        "layouts": {
            "collapsed": {
                "type": "stack",
                "dir": "vertical",
                "children": [
                    {"type": "label", "text": "Lenses"},
                    {"type": "dot", "bind": {"feed": "rollouts", "path": "primary.tone"}},
                    {"type": "badge", "bind": {"feed": "rollouts", "path": "active_count"}},
                ],
            },
            "32": {
                "type": "stack",
                "dir": "vertical",
                "children": [
                    {"type": "icon", "icon": "lenses.svg"},
                    {"type": "dot", "bind": {"feed": "rollouts", "path": "primary.tone"}},
                ],
            },
            "64": {
                "type": "stack",
                "dir": "vertical",
                "children": [
                    {"type": "icon", "icon": "lenses.svg"},
                    {"type": "badge", "bind": {"feed": "rollouts", "path": "active_count"}},
                ],
            },
            "96": {
                "type": "stack",
                "dir": "vertical",
                "children": [
                    {"type": "icon", "icon": "lenses.svg"},
                    {"type": "badge", "bind": {"feed": "rollouts", "path": "active_count"}},
                    {"type": "dot", "bind": {"feed": "rollouts", "path": "primary.tone"}},
                ],
            },
            "128": {
                "type": "stack",
                "dir": "vertical",
                "children": [
                    {"type": "icon", "icon": "lenses.svg"},
                    {"type": "label", "bind": {"feed": "rollouts", "path": "primary.summary_line"}},
                ],
            },
        },
        "feeds": [
            {
                "id": "rollouts",
                "url": "/api/docklet/feeds/rollouts",
                "refresh_ms": 8000,
            },
        ],
    }


def _tone_for_row(row: dict[str, Any]) -> str:
    if row.get("failed"):
        return "error"
    if row.get("active") or row.get("pending"):
        return "busy"
    return "ok"


def _summary_line(row: dict[str, Any]) -> str:
    env_id = str(row.get("environment") or row.get("env_id") or "env")
    if row.get("pending"):
        return f"{env_id} · pending"
    step = str(row.get("step_label") or "").strip()
    if step:
        return f"{env_id} · {step}"
    if row.get("failed"):
        return f"{env_id} · failed"
    return env_id


def _row_priority(row: dict[str, Any]) -> tuple[int, int]:
    if row.get("failed"):
        return (0, 0)
    if row.get("active") and not row.get("pending"):
        return (1, -int(row.get("eta_sec") or 0))
    if row.get("pending"):
        return (2, 0)
    return (9, 0)


def collect_rollout_rows(
    workspace_root: Path,
    *,
    rollout_status_fn: Callable[[Path, str], dict[str, Any]] | None = None,
    lock_fn: Callable[[Path, str], dict[str, Any] | None] | None = None,
) -> list[dict[str, Any]]:
    status_fn = rollout_status_fn or fleet_deploy_client.read_rollout_status
    lock_read = lock_fn or read_lock
    rows: list[dict[str, Any]] = []
    grouped = discover_pipelines(workspace_root)
    for project, pipes in grouped.items():
        for _pipeline_id, path in pipes.items():
            try:
                pipeline = parse_pipeline_yaml(path)
            except (OSError, ValueError):
                continue
            for env in pipeline.get("environments") or []:
                if not isinstance(env, dict):
                    continue
                env_id = str(env.get("id") or "").strip()
                service_id = service_id_for_pipeline_env(pipeline, env_id)
                if not env_id or not service_id:
                    continue
                fleet_status = status_fn(workspace_root, service_id)
                maintenance = bool(fleet_status.get("maintenance"))
                failed = bool(fleet_status.get("failed"))
                lock = lock_read(workspace_root, env_id)
                pending = bool(lock) and not maintenance and not failed
                active = maintenance or failed or pending
                step_label = str(
                    fleet_status.get("current_step_label")
                    or fleet_status.get("current_step")
                    or ""
                ).strip()
                job_id = str(fleet_status.get("job_id") or (lock or {}).get("job_id") or "")
                rows.append(
                    {
                        "project": project,
                        "environment": env_id,
                        "env_id": env_id,
                        "service_id": service_id,
                        "active": active,
                        "pending": pending,
                        "failed": failed,
                        "maintenance": maintenance,
                        "step_label": step_label,
                        "eta_sec": int(fleet_status.get("eta_sec") or 0),
                        "progress_pct": int(fleet_status.get("progress_pct") or 0),
                        "error": str(fleet_status.get("error") or ""),
                        "job_id": job_id,
                        "tone": _tone_for_row(
                            {
                                "active": active,
                                "pending": pending,
                                "failed": failed,
                            }
                        ),
                        "summary_line": _summary_line(
                            {
                                "environment": env_id,
                                "pending": pending,
                                "step_label": step_label,
                                "failed": failed,
                            }
                        ),
                    }
                )
    return rows


def feed_rollouts(
    workspace_root: Path,
    *,
    rollout_status_fn: Callable[[Path, str], dict[str, Any]] | None = None,
    lock_fn: Callable[[Path, str], dict[str, Any] | None] | None = None,
) -> dict[str, Any]:
    environments = collect_rollout_rows(
        workspace_root,
        rollout_status_fn=rollout_status_fn,
        lock_fn=lock_fn,
    )
    active_rows = [row for row in environments if row.get("active")]
    active_count = len(active_rows)
    primary: dict[str, Any] = {
        "tone": "ok",
        "summary_line": "",
        "step_label": "",
        "environment": "",
        "job_id": "",
    }
    if active_rows:
        primary_row = sorted(active_rows, key=_row_priority)[0]
        primary = {
            "tone": primary_row.get("tone") or "busy",
            "summary_line": primary_row.get("summary_line") or "",
            "step_label": primary_row.get("step_label") or "",
            "environment": primary_row.get("environment") or "",
            "job_id": primary_row.get("job_id") or "",
        }
    return {
        "active_count": active_count,
        "primary": primary,
        "environments": environments,
        "refresh_ms": 3000 if active_count else 8000,
    }
