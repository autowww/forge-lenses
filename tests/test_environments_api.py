"""Tests for Lenses environments API proxy."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from lenses.environments.feature_flag import experimental_environments_enabled
from lenses.environments.http import handle_environments_get, handle_environments_post


def test_feature_flag_off_returns_disabled(tmp_path: Path):
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    with patch("lenses.environments.http.experimental_environments_enabled", return_value=False):
        assert handle_environments_get(workspace_root=tmp_path, path="/api/environments", send_json=send)
    assert sent[-1][1].get("feature_disabled") is True


def test_post_from_non_loopback_returns_403(tmp_path: Path):
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    with patch("lenses.environments.http.experimental_environments_enabled", return_value=True):
        assert handle_environments_post(
            workspace_root=tmp_path,
            post_path="/api/environments",
            body={"app": "forge-market-studio", "env_id": "dev", "template_id": "forge_market_studio"},
            send_json=send,
            may_run_actions=lambda _ip: False,
            client_ip="203.0.113.1",
        )
    assert sent[-1][0] == 403


def test_provision_payload_maps_to_fleet_call(tmp_path: Path):
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    with patch("lenses.environments.http.experimental_environments_enabled", return_value=True):
        with patch(
            "lenses.environments.http.fleet_client.provision_environment",
            return_value={"ok": True, "scheduled": True},
        ) as mock_prov:
            handle_environments_post(
                workspace_root=tmp_path,
                post_path="/api/environments",
                body={
                    "app": "forge-market-studio",
                    "env_id": "dev",
                    "template_id": "forge_market_studio",
                    "seed": "clean",
                },
                send_json=send,
                may_run_actions=lambda _ip: True,
                client_ip="127.0.0.1",
            )
    mock_prov.assert_called_once()
    args = mock_prov.call_args[0][1]
    assert args["app"] == "forge-market-studio"
    assert args["env_id"] == "dev"


def test_telemetry_proxy(tmp_path: Path):
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    with patch("lenses.environments.http.experimental_environments_enabled", return_value=True):
        with patch(
            "lenses.environments.http.fleet_client.environment_telemetry",
            return_value={"ok": True, "telemetry": [{"id": "app--dev"}]},
        ) as mock_tel:
            assert handle_environments_get(workspace_root=tmp_path, path="/api/environments/telemetry", send_json=send)
    mock_tel.assert_called_once()
    assert sent[-1][1]["telemetry"][0]["id"] == "app--dev"


def test_experimental_flag_env():
    import os

    os.environ.pop("LENSES_EXPERIMENTAL_ENVIRONMENTS", None)
    assert experimental_environments_enabled() is True
    os.environ["LENSES_EXPERIMENTAL_ENVIRONMENTS"] = "0"
    try:
        assert experimental_environments_enabled() is False
    finally:
        os.environ.pop("LENSES_EXPERIMENTAL_ENVIRONMENTS", None)
        assert experimental_environments_enabled() is True
