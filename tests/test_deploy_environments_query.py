"""The deploy and environments GET handlers must see the request's query string.

``LensesHandler.do_GET`` routes on a path without its query. Before this test the two handlers
read the query from that path, found none, and answered ``project_required`` (or dropped the
``app`` filter) for every request that carried parameters.
"""

from __future__ import annotations

import json
import threading
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

import pytest

from lenses.deploy_orchestrator.http import handle_deploy_get
from lenses.environments.http import handle_environments_get

DEPLOY_FLAG = "lenses.deploy_orchestrator.http.experimental_deploy_orchestration_enabled"
ENV_FLAG = "lenses.environments.http.experimental_environments_enabled"


def _collector() -> tuple[list[tuple[int, dict]], callable]:
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    return sent, send


def test_deploy_pipelines_reads_project_from_the_separate_query(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(DEPLOY_FLAG, return_value=True), patch(
        "lenses.deploy_orchestrator.http.discover_pipelines", return_value={"alpha": {}}
    ):
        assert handle_deploy_get(
            workspace_root=tmp_path, path="/api/deploy/pipelines", query="project=alpha", send_json=send
        )
    assert sent[-1] == (200, {"ok": True, "project": "alpha", "pipelines": {}})


def test_deploy_pipelines_without_a_project_is_still_rejected(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(DEPLOY_FLAG, return_value=True):
        assert handle_deploy_get(workspace_root=tmp_path, path="/api/deploy/pipelines", query="", send_json=send)
    assert sent[-1] == (400, {"ok": False, "error": "project_required"})


def test_deploy_query_attached_to_the_path_is_honoured(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(DEPLOY_FLAG, return_value=True), patch(
        "lenses.deploy_orchestrator.http.discover_pipelines", return_value={"alpha": {}}
    ):
        assert handle_deploy_get(
            workspace_root=tmp_path, path="/api/deploy/pipelines?project=alpha", send_json=send
        )
    assert sent[-1][0] == 200
    assert sent[-1][1]["project"] == "alpha"


def test_deploy_job_status_and_flow_script_read_their_ids(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(DEPLOY_FLAG, return_value=True), patch(
        "lenses.deploy_orchestrator.http.fleet_deploy_client.get_job_status",
        return_value={"ok": True, "job_id": "job-1"},
    ) as job_status, patch(
        "lenses.deploy_orchestrator.http.fleet_deploy_client.get_infra_flow",
        return_value={"ok": True, "flow_id": "flow-1"},
    ) as flow:
        assert handle_deploy_get(
            workspace_root=tmp_path, path="/api/deploy/job_status", query="job_id=job-1", send_json=send
        )
        assert handle_deploy_get(
            workspace_root=tmp_path, path="/api/deploy/flow_script", query="flow_id=flow-1", send_json=send
        )
    job_status.assert_called_once_with(tmp_path, "job-1")
    flow.assert_called_once_with(tmp_path, "flow-1")
    assert [code for code, _ in sent] == [200, 200]


def test_deploy_disabled_answer_does_not_depend_on_the_query(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(DEPLOY_FLAG, return_value=False):
        assert handle_deploy_get(
            workspace_root=tmp_path, path="/api/deploy/pipelines", query="project=alpha", send_json=send
        )
    assert sent[-1] == (200, {"ok": False, "feature_disabled": True})


def test_environments_list_passes_the_app_filter(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(ENV_FLAG, return_value=True), patch(
        "lenses.environments.http.fleet_client.list_environments",
        return_value={"ok": True, "environments": []},
    ) as listing:
        assert handle_environments_get(
            workspace_root=tmp_path, path="/api/environments", query="app=demo", send_json=send
        )
    listing.assert_called_once_with(tmp_path, app="demo")
    assert sent[-1][0] == 200


def test_environments_list_without_a_query_has_no_filter(tmp_path: Path) -> None:
    sent, send = _collector()
    with patch(ENV_FLAG, return_value=True), patch(
        "lenses.environments.http.fleet_client.list_environments",
        return_value={"ok": True, "environments": []},
    ) as listing:
        assert handle_environments_get(workspace_root=tmp_path, path="/api/environments", send_json=send)
    listing.assert_called_once_with(tmp_path, app=None)


@pytest.fixture()
def lenses_server(tmp_path: Path):
    wr = tmp_path / "ws"
    (wr / ".lenses-local").mkdir(parents=True)
    from lenses.auth_session import SessionManager
    from lenses.serve import LensesHandler

    LensesHandler.workspace_root = wr
    LensesHandler.registry = {}
    LensesHandler.expected_github_login = None
    LensesHandler.session_manager = SessionManager(wr)
    server = ThreadingHTTPServer(("127.0.0.1", 0), LensesHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server.server_address[1]
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=10)


def _get_json(port: int, path: str) -> tuple[int, dict]:
    connection = HTTPConnection("127.0.0.1", port)
    connection.request("GET", path)
    response = connection.getresponse()
    raw = response.read().decode("utf-8")
    connection.close()
    return response.status, json.loads(raw) if raw else {}


def test_the_real_server_hands_the_query_to_both_handlers(lenses_server: int) -> None:
    with patch(DEPLOY_FLAG, return_value=True), patch(ENV_FLAG, return_value=True), patch(
        "lenses.deploy_orchestrator.http.discover_pipelines", return_value={"alpha": {}}
    ), patch(
        "lenses.environments.http.fleet_client.list_environments",
        return_value={"ok": True, "environments": []},
    ) as listing:
        status, body = _get_json(lenses_server, "/api/deploy/pipelines?project=alpha")
        assert (status, body.get("project")) == (200, "alpha")

        status, body = _get_json(lenses_server, "/api/deploy/pipelines")
        assert (status, body.get("error")) == (400, "project_required")

        status, _ = _get_json(lenses_server, "/api/environments?app=demo")
        assert status == 200
    listing.assert_called_once()
    assert listing.call_args.kwargs == {"app": "demo"}
