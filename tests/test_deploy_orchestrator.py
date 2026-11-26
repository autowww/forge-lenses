"""Tests for deploy orchestration pipeline."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_PIPELINE = ROOT / "tests" / "fixtures" / "deploy" / "delivery-pipeline.yaml"


@pytest.fixture
def ws(tmp_path, monkeypatch):
    monkeypatch.setenv("LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION", "1")
    monkeypatch.setenv("LENSES_EXPERIMENTAL_ORCHESTRATION_GRAPH", "1")
    ws = tmp_path / "workspace"
    project = ws / "forge-market"
    (project / "forge").mkdir(parents=True)
    (project / "forge" / "delivery-pipeline.yaml").write_text(
        SAMPLE_PIPELINE.read_text(encoding="utf-8"), encoding="utf-8"
    )
    return ws


def test_pipeline_parse_and_validate(ws: Path):
    from lenses.deploy_orchestrator.pipeline_spec import load_pipeline_for_project

    out = load_pipeline_for_project(ws, "forge-market")
    assert out["ok"] is True
    assert out["pipeline"]["app"] == "forge-market-studio"
    assert len(out["pipeline"]["gates"]) >= 3


def test_gate_digest_binding(ws: Path, monkeypatch):
    from lenses.deploy_orchestrator.gates import run_gate
    from lenses.deploy_orchestrator.state import create_release

    release = create_release(ws, project="forge-market", environment="dev", digest="sha256:abc123")
    gate = {"id": "digest_bound", "kind": "digest_match", "environment": "dev", "required": True}
    with patch("lenses.deploy_orchestrator.gates.fleet_deploy_client.get_app_deployment") as mock_dep:
        mock_dep.return_value = {"ok": True, "digest": "sha256:abc123"}
        row = run_gate(ws, project="forge-market", release_id=release["id"], gate=gate, digest="sha256:abc123")
    assert row["evidence"]["status"] == "pass"
    with patch("lenses.deploy_orchestrator.gates.fleet_deploy_client.get_app_deployment") as mock_dep:
        mock_dep.return_value = {"ok": True, "digest": "sha256:other"}
        row2 = run_gate(ws, project="forge-market", release_id=release["id"], gate=gate, digest="sha256:abc123")
    assert row2["evidence"]["status"] == "fail"


def test_freeze_window_blocks_promotion(ws: Path):
    from lenses.deploy_orchestrator.gates import in_freeze_window

    env = {
        "freeze_windows": [
            {
                "days": ["mon", "tue", "wed", "thu", "fri"],
                "from": "09:00",
                "to": "17:00",
                "tz": "UTC",
            }
        ]
    }
    wed = datetime(2026, 8, 26, 12, 0, tzinfo=ZoneInfo("UTC"))
    blocked, _ = in_freeze_window(env, now=wed)
    assert blocked is True
    sat = datetime(2026, 8, 29, 12, 0, tzinfo=ZoneInfo("UTC"))
    blocked_sat, _ = in_freeze_window(env, now=sat)
    assert blocked_sat is False


def test_deploy_returns_409_on_fleet_rollout_conflict(ws: Path, monkeypatch):
    from lenses.deploy_orchestrator.http import handle_deploy_post

    out: dict = {}

    def send(code, payload):
        out["code"] = code
        out["payload"] = payload

    with patch("lenses.deploy_orchestrator.http.fleet_deploy_client.submit_infra_flow") as mock_submit:
        mock_submit.return_value = {
            "ok": False,
            "http_status": 409,
            "error": "rollout_in_progress",
            "service_id": "market-studio-dev",
            "active_job_id": "abc123",
        }
        handle_deploy_post(
            workspace_root=ws,
            post_path="/api/deploy/deploy",
            body={"project": "forge-market", "environment": "dev"},
            send_json=send,
            may_run_actions=lambda _ip: True,
            client_ip="127.0.0.1",
        )
    assert out["code"] == 409
    assert out["payload"]["error"] == "rollout_in_progress"


def test_sweep_stale_lock_releases_terminal_job(ws: Path):
    from lenses.deploy_orchestrator.locks import acquire_lock, read_lock, sweep_stale_lock

    acquire_lock(ws, environment="dev", release_id="rel-1", job_id="job-done")
    sweep_stale_lock(ws, "dev", job_status_fn=lambda _jid: {"status": "completed"})
    assert read_lock(ws, "dev") is None


def test_promote_requires_confirm(ws: Path):
    from lenses.deploy_orchestrator.http import handle_deploy_post
    from lenses.deploy_orchestrator.state import create_release

    release = create_release(ws, project="forge-market", environment="dev", digest="sha256:deadbeef")
    out: dict = {}

    def send(code, payload):
        out["code"] = code
        out["payload"] = payload

    handle_deploy_post(
        workspace_root=ws,
        post_path="/api/deploy/promote",
        body={"release_id": release["id"], "from": "dev", "to": "prod"},
        send_json=send,
        may_run_actions=lambda _ip: True,
        client_ip="127.0.0.1",
    )
    assert out["code"] == 400
    assert out["payload"]["error"] == "confirm_human_approval_required"
