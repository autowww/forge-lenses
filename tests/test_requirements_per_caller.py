"""The list and the record answer for one caller."""

from __future__ import annotations

import json
import threading
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

from clear_ui_ws import EXPECTED, build_workspace, use_file_check_validate
from lenses.requirements.access import resolve_access
from lenses.requirements.http import handle_requirements_get
from lenses.requirements.read_model import build_requirements_list
from lenses.requirements.record import build_requirement_record

READ_ONLY = "You have read-only access to this repository."

_POLICY = {
    "version": 1,
    "policy_enabled": True,
    "bootstrap_completed": True,
    "super_admins": ["root"],
    "projects": {
        "alpha": {
            "members": {
                "vera": {"role": "viewer"},
                "mel": {"role": "member"},
                "kim": {"role": "member"},
            }
        },
        "beta": {
            "members": {
                "vera": {"role": "viewer"},
                "kim": {"role": "viewer"},
            }
        },
    },
}

_MISSING = {
    "ok": False,
    "error": "requirement_not_found",
    "detail": "No requirements repository is named beta.",
}


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


@pytest.fixture(autouse=True)
def _no_allow_actions(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LENSES_ALLOW_ACTIONS", raising=False)


def _enforce(ws: Path) -> None:
    dest = ws / ".lenses-local"
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "lenses-access.json").write_text(json.dumps(_POLICY), encoding="utf-8")


def _caller(ws: Path, login: str | None, ip: str = "127.0.0.1"):
    return lambda repo: resolve_access(ws, {}, repo, session_login=login, client_ip=ip)


def _alpha_keys() -> set[str]:
    return {key for key in EXPECTED if key.startswith("alpha:")}


def _by_key(payload: dict) -> dict[str, dict]:
    return {item["key"]: item for item in payload["requirements"]}


def test_without_access_for_every_repository_is_open(ws: Path) -> None:
    payload = build_requirements_list(ws)
    assert set(_by_key(payload)) == set(EXPECTED)
    assert all(row["can_mutate"] is True for row in payload["repos"])
    assert payload["can_mutate"] is True


def test_read_only_without_access_for_marks_every_repository(ws: Path) -> None:
    payload = build_requirements_list(ws, read_only=True)
    assert all(row["can_mutate"] is False for row in payload["repos"])
    assert payload["can_mutate"] is False


def test_a_member_of_one_repository_sees_only_it(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "mel"))
    assert [row["name"] for row in payload["repos"]] == ["alpha"]
    assert set(_by_key(payload)) == _alpha_keys()
    assert payload["repos"][0]["can_mutate"] is True
    assert payload["can_mutate"] is True


def test_a_viewer_sees_both_and_can_mutate_neither(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "vera"))
    assert [row["name"] for row in payload["repos"]] == ["alpha", "beta"]
    assert all(row["can_mutate"] is False for row in payload["repos"])
    assert payload["can_mutate"] is False
    assert all(item["needs_you"] is False for item in payload["requirements"])
    item = _by_key(payload)["alpha:M1E3"]
    assert item["next_action"]["enabled"] is False
    assert item["next_action"]["blocked_reason"] == READ_ONLY


def test_access_is_decided_per_repository(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "kim"))
    rows = {row["name"]: row for row in payload["repos"]}
    assert rows["alpha"]["can_mutate"] is True
    assert rows["beta"]["can_mutate"] is False
    assert payload["can_mutate"] is True
    assert _by_key(payload)["alpha:M1E3"]["next_action"]["enabled"] is True
    assert all(
        item["needs_you"] is False
        for item in payload["requirements"]
        if item["key"].startswith("beta:")
    )


def test_a_super_admin_sees_and_mutates_everything(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "root"))
    assert set(_by_key(payload)) == set(EXPECTED)
    assert all(row["can_mutate"] is True for row in payload["repos"])
    assert payload["can_mutate"] is True


def test_no_session_sees_nothing_when_access_is_enforced(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, None))
    assert payload["ok"] is True
    assert payload["repos"] == []
    assert payload["requirements"] == []
    assert payload["errors"] == []
    assert payload["can_mutate"] is False


def test_a_remote_client_reads_and_cannot_mutate(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "mel", ip="10.0.0.5"))
    assert [row["name"] for row in payload["repos"]] == ["alpha"]
    assert payload["repos"][0]["can_mutate"] is False


def test_an_unreadable_repository_is_never_built(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import lenses.requirements.read_model as read_model

    real = read_model.build_epic_spec_board_payload

    def boom(workspace_root, *, repo_hint, wbs_rel, roadmap_rel=None):
        if repo_hint == "beta":
            raise RuntimeError("boom")
        return real(workspace_root, repo_hint=repo_hint, wbs_rel=wbs_rel, roadmap_rel=roadmap_rel)

    monkeypatch.setattr(read_model, "build_epic_spec_board_payload", boom)
    _enforce(ws)
    payload = build_requirements_list(ws, access_for=_caller(ws, "mel"))
    assert payload["errors"] == []
    assert set(_by_key(payload)) == _alpha_keys()


def test_the_repo_filter_cannot_reach_an_unreadable_repository(ws: Path) -> None:
    _enforce(ws)
    payload = build_requirements_list(ws, repo_filter=["beta"], access_for=_caller(ws, "mel"))
    assert payload["repos"] == []
    assert payload["requirements"] == []
    assert payload["errors"] == []


def test_errors_carry_the_type_name_only(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import lenses.requirements.read_model as read_model

    real = read_model.build_epic_spec_board_payload

    def boom(workspace_root, *, repo_hint, wbs_rel, roadmap_rel=None):
        if repo_hint == "beta":
            raise RuntimeError("secret /home/x")
        return real(workspace_root, repo_hint=repo_hint, wbs_rel=wbs_rel, roadmap_rel=roadmap_rel)

    monkeypatch.setattr(read_model, "build_epic_spec_board_payload", boom)
    payload = build_requirements_list(ws)
    assert payload["errors"] == [{"repo": "beta", "error": "RuntimeError"}]
    assert "secret" not in json.dumps(payload)


def test_the_record_of_an_unreadable_repository_is_a_missing_one(ws: Path) -> None:
    _enforce(ws)
    caller = _caller(ws, "mel")
    assert build_requirement_record(ws, "beta:M1E1", access_for=caller) == _MISSING
    gamma = {**_MISSING, "detail": "No requirements repository is named gamma."}
    assert build_requirement_record(ws, "gamma:M1E1", access_for=caller) == gamma


def test_an_unreadable_record_is_decided_before_the_board(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(*_args: object, **_kwargs: object) -> dict:
        raise RuntimeError("board was built")

    monkeypatch.setattr("lenses.requirements.record.build_epic_spec_board_payload", boom)
    _enforce(ws)
    assert build_requirement_record(ws, "beta:M1E1", access_for=_caller(ws, "mel")) == _MISSING


def test_the_record_can_mutate_is_per_caller(ws: Path) -> None:
    _enforce(ws)
    vera = build_requirement_record(ws, "alpha:M1E3", access_for=_caller(ws, "vera"))
    assert vera["can_mutate"] is False
    assert vera["next_action"]["enabled"] is False
    assert vera["next_action"]["blocked_reason"] == READ_ONLY
    mel = build_requirement_record(ws, "alpha:M1E3", access_for=_caller(ws, "mel"))
    assert mel["can_mutate"] is True
    assert mel["next_action"]["enabled"] is True


def test_the_record_without_access_for_is_open(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    assert record["ok"] is True
    assert record["can_mutate"] is True
    assert record["next_action"]["enabled"] is True


def _capture() -> tuple[list[tuple[int, dict]], object]:
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    return sent, send


def test_the_handler_passes_access_through(ws: Path) -> None:
    _enforce(ws)
    caller = _caller(ws, "mel")
    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements",
        query="",
        send_json=send,
        access_for=caller,
    )
    code, body = sent[-1]
    assert code == 200
    assert [row["name"] for row in body["repos"]] == ["alpha"]

    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/beta:M1E1",
        query="",
        send_json=send,
        access_for=caller,
    )
    code, body = sent[-1]
    assert code == 404
    assert body["error"] == "requirement_not_found"

    sent, send = _capture()
    assert handle_requirements_get(
        workspace_root=ws,
        path="/api/requirements/alpha:M1E3",
        query="",
        send_json=send,
        access_for=caller,
    )
    assert sent[-1][0] == 200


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
    server = ThreadingHTTPServer(("127.0.0.1", 0), LensesHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield port, wr, LensesHandler
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=10)


def _get(port: int, path: str, sid: str | None = None) -> tuple[int, dict]:
    connection = HTTPConnection("127.0.0.1", port)
    headers = {}
    if sid is not None:
        headers["Cookie"] = f"lenses_session={sid}"
    connection.request("GET", path, headers=headers)
    response = connection.getresponse()
    raw = response.read().decode("utf-8")
    connection.close()
    try:
        body = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        body = {"_raw": raw}
    return response.status, body if isinstance(body, dict) else {}


def test_http_an_open_workspace_is_unchanged(requirements_http_server: tuple) -> None:
    port, _wr, _handler = requirements_http_server
    status, body = _get(port, "/api/requirements")
    assert status == 200
    assert {item["key"] for item in body["requirements"]} == set(EXPECTED)
    assert body["can_mutate"] is True
    assert all(row["can_mutate"] is True for row in body["repos"])


def test_http_no_session_sees_nothing_when_enforced(requirements_http_server: tuple) -> None:
    port, wr, _handler = requirements_http_server
    _enforce(wr)
    status, body = _get(port, "/api/requirements")
    assert status == 200
    assert body["repos"] == []
    assert body["requirements"] == []
    status, record = _get(port, "/api/requirements/alpha%3AM1E3")
    assert status == 404
    assert record["error"] == "requirement_not_found"


def test_http_a_member_sees_one_repository(requirements_http_server: tuple) -> None:
    port, wr, handler = requirements_http_server
    _enforce(wr)
    sid = handler.session_manager.create_session("mel")
    status, body = _get(port, "/api/requirements", sid=sid)
    assert status == 200
    assert [row["name"] for row in body["repos"]] == ["alpha"]
    beta_status, beta = _get(port, "/api/requirements/beta%3AM1E1", sid=sid)
    gamma_status, gamma = _get(port, "/api/requirements/gamma%3AM1E1", sid=sid)
    assert beta_status == 404
    assert gamma_status == 404
    beta["detail"] = str(beta["detail"]).replace("beta", "gamma")
    assert beta == gamma


def test_http_a_viewer_reads_and_cannot_mutate(requirements_http_server: tuple) -> None:
    port, wr, handler = requirements_http_server
    _enforce(wr)
    sid = handler.session_manager.create_session("vera")
    status, body = _get(port, "/api/requirements", sid=sid)
    assert status == 200
    assert {row["name"] for row in body["repos"]} == {"alpha", "beta"}
    assert body["can_mutate"] is False
    record_status, record = _get(port, "/api/requirements/alpha%3AM1E3", sid=sid)
    assert record_status == 200
    assert record["can_mutate"] is False


def test_http_an_unknown_session_cookie_is_no_session(requirements_http_server: tuple) -> None:
    port, wr, _handler = requirements_http_server
    _enforce(wr)
    status, body = _get(port, "/api/requirements", sid="not-a-session")
    assert status == 200
    assert body["repos"] == []
