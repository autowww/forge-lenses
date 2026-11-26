"""GET /api/requirements list and record."""

from __future__ import annotations

import json
import threading
from http.client import HTTPConnection
from pathlib import Path

import pytest

from clear_ui_ws import EXPECTED, build_workspace, use_file_check_validate
from lenses.requirements.http import handle_requirements_get


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _capture() -> tuple[list[tuple[int, dict]], object]:
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    return sent, send


def test_other_paths_are_not_handled(ws: Path) -> None:
    sent, send = _capture()
    for path in ("/api/requirementsx", "/api/deploy", "/api/requirement"):
        assert (
            handle_requirements_get(
                workspace_root=ws,
                path=path,
                query="",
                send_json=send,
            )
            is False
        )
    assert sent == []


def test_list_returns_every_fixture_requirement(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 200
    assert body["ok"] is True
    assert {item["key"] for item in body["requirements"]} == set(EXPECTED)


def test_list_repo_filter_is_repeatable(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="repo=beta",
        send_json=send,
    )
    beta_keys = {item["key"] for item in sent[-1][1]["requirements"]}
    assert beta_keys == {key for key in EXPECTED if key.startswith("beta:")}

    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="repo=alpha&repo=beta",
        send_json=send,
    )
    assert {item["key"] for item in sent[-1][1]["requirements"]} == set(EXPECTED)


def test_record_by_encoded_and_plain_key(ws: Path) -> None:
    for path in ("/api/requirements/alpha%3AM1E3", "/api/requirements/alpha:M1E3"):
        sent, send = _capture()
        assert handle_requirements_get(
            workspace_root=ws,
            path=path,
            query="",
            send_json=send,
        )
        code, body = sent[-1]
        assert code == 200
        assert body["key"] == "alpha:M1E3"


def test_record_invalid_key_is_400(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/M1E3",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 400
    assert body["error"] == "invalid_key"


def test_record_unknown_is_404(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/alpha:M9E9",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 404
    assert body["error"] == "requirement_not_found"


def test_deeper_path_is_404_not_found(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/alpha:M1E3/plan",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 404
    assert body["error"] == "not_found"


def test_encoded_slash_cannot_escape(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/..%2Falpha%3AM1E3",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 400
    assert body["error"] == "invalid_key"


def test_read_only_is_passed_through(ws: Path) -> None:
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="",
        send_json=send,
        read_only=True,
    )
    assert sent[-1][0] == 200
    assert sent[-1][1]["can_mutate"] is False

    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/alpha:M1E3",
        query="",
        send_json=send,
        read_only=True,
    )
    assert sent[-1][0] == 200
    assert sent[-1][1]["can_mutate"] is False


def test_builder_failure_is_500_without_the_message(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def boom(*_args: object, **_kwargs: object) -> dict:
        raise RuntimeError("secret path /home/x")

    monkeypatch.setattr("lenses.requirements.http.build_requirements_list", boom)
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="",
        send_json=send,
    )
    code, body = sent[-1]
    assert code == 500
    assert body["error"] == "read_model_failed"
    assert body["detail"] == "RuntimeError"
    assert "secret" not in json.dumps(body)


@pytest.fixture()
def requirements_http_server(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    use_file_check_validate(monkeypatch)
    wr = build_workspace(tmp_path / "ws")
    (wr / ".lenses-local").mkdir(parents=True, exist_ok=True)
    from lenses.auth_session import SessionManager
    from lenses.serve import LensesHandler

    LensesHandler.workspace_root = wr
    LensesHandler.registry = {}
    LensesHandler.expected_github_login = None
    LensesHandler.session_manager = SessionManager(wr)
    from http.server import ThreadingHTTPServer

    server = ThreadingHTTPServer(("127.0.0.1", 0), LensesHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield port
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
    try:
        body = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        body = {"_raw": raw}
    return response.status, body if isinstance(body, dict) else {}


def test_http_list_and_record_through_the_real_server(requirements_http_server: int) -> None:
    status, body = _get_json(requirements_http_server, "/api/requirements")
    assert status == 200
    assert {item["key"] for item in body["requirements"]} == set(EXPECTED)
    assert body["can_mutate"] is True

    status, body = _get_json(requirements_http_server, "/api/requirements/beta%3AM1E1")
    assert status == 200
    assert body["phase"] == "build"
    assert body["next_action"]["enabled"] is False

    status, body = _get_json(requirements_http_server, "/api/requirements/alpha%3AM9E9")
    assert status == 404
    assert body["error"] == "requirement_not_found"


def test_http_existing_endpoint_still_served(requirements_http_server: int) -> None:
    status, body = _get_json(
        requirements_http_server,
        "/api/epic-spec-board?wbs_p=alpha/docs/requirements/WBS.md&repo=alpha",
    )
    assert status == 200
    assert body.get("ok") is True
