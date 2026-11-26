"""Forge Lenses docklet API tests."""

from __future__ import annotations

from pathlib import Path

from lenses.docklet_api import build_manifest, collect_rollout_rows, feed_rollouts


def _write_pipeline(root: Path, project: str, envs: str) -> None:
    proj = root / project / "forge"
    proj.mkdir(parents=True)
    (proj / "delivery-pipeline.yaml").write_text(
        f"project: {project}\n"
        f"environments:\n{envs}",
        encoding="utf-8",
    )


def test_manifest_has_rollouts_feed():
    manifest = build_manifest()
    assert manifest["schema"] == "forge.studio_docklet.v1"
    assert manifest["catalog_id"] == "lenses"
    feed_ids = {f["id"] for f in manifest["feeds"]}
    assert "rollouts" in feed_ids


def test_feed_rollouts_idle(tmp_path: Path):
    _write_pipeline(
        tmp_path,
        "forge-market",
        "  - id: dev\n    rank: 1\n    gateway_slug: g\n"
        "    container_service_id: market-studio-dev\n    compose_root: /tmp\n    host_port: 1\n",
    )

    def _status(_root: Path, service_id: str) -> dict:
        return {"ok": True, "service_id": service_id, "maintenance": False, "failed": False}

    payload = feed_rollouts(tmp_path, rollout_status_fn=_status, lock_fn=lambda _r, _e: None)
    assert payload["active_count"] == 0
    assert payload["primary"]["tone"] == "ok"
    assert payload["refresh_ms"] == 8000


def test_feed_rollouts_active_and_pending(tmp_path: Path):
    _write_pipeline(
        tmp_path,
        "forge-market",
        "  - id: prod\n    rank: 2\n    gateway_slug: g\n"
        "    container_service_id: market-studio\n    compose_root: /tmp\n    host_port: 2\n"
        "  - id: dev\n    rank: 1\n    gateway_slug: g\n"
        "    container_service_id: market-studio-dev\n    compose_root: /tmp\n    host_port: 1\n",
    )

    def _status(_root: Path, service_id: str) -> dict:
        if service_id == "market-studio":
            return {
                "ok": True,
                "service_id": service_id,
                "maintenance": True,
                "failed": False,
                "current_step_label": "migrate",
                "eta_sec": 60,
                "job_id": "job-prod",
            }
        return {"ok": True, "service_id": service_id, "maintenance": False, "failed": False}

    def _lock(_root: Path, env_id: str) -> dict | None:
        if env_id == "dev":
            return {"environment": "dev", "job_id": "job-dev", "release_id": "r1"}
        return None

    rows = collect_rollout_rows(tmp_path, rollout_status_fn=_status, lock_fn=_lock)
    assert len(rows) == 2
    prod = next(r for r in rows if r["environment"] == "prod")
    dev = next(r for r in rows if r["environment"] == "dev")
    assert prod["active"] is True
    assert prod["step_label"] == "migrate"
    assert dev["pending"] is True
    assert dev["job_id"] == "job-dev"

    payload = feed_rollouts(tmp_path, rollout_status_fn=_status, lock_fn=_lock)
    assert payload["active_count"] == 2
    assert payload["primary"]["environment"] == "prod"
    assert "migrate" in payload["primary"]["summary_line"]
    assert payload["refresh_ms"] == 3000
