"""POST /api/requirements: the mutation pipeline and evidence approval."""

from __future__ import annotations

import json
import shutil
import threading
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import open_access, resolve_access
from lenses.requirements.idempotency import store_path
from lenses.requirements.ledger import ledger_path, read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.record import build_requirement_record

APPROVE = "/api/requirements/alpha:M1E7/evidence/approve"
_ACTOR = "local-dev@lenses.loopback"
_PROPOSAL = Path("alpha/openspec/changes/epic-m1e7/proposal.md")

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


def _post(
    ws: Path,
    path: str,
    body: dict,
    *,
    key: str | None = "idem-key-0001",
    access_for=None,
    client_allowed: bool = True,
):
    sent: dict = {}

    def send(status: int, payload: dict, extra_headers: dict | None = None) -> None:
        sent["row"] = (status, payload, extra_headers or {})

    handled = handle_requirements_post(
        workspace_root=ws,
        post_path=path,
        body=body,
        idempotency_key=key,
        access_for=open_access() if access_for is None else access_for,
        client_allowed=client_allowed,
        send_json=send,
    )
    if "row" not in sent:
        return handled, None, None, {}
    status, payload, headers = sent["row"]
    return handled, status, payload, headers


def _evidence(ws: Path, key: str = "alpha:M1E7") -> dict:
    record = build_requirement_record(ws, key)
    run = record["run"]
    return {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
        "run_id": run["run_id"],
        "commit": run["commit"],
    }


def _nothing_written(ws: Path) -> None:
    assert not (ws / ".lenses-local" / "requirements").exists()
    assert not (ws / ".lenses-local" / "requirements-idempotency").exists()


def _append(path: Path, line: str) -> None:
    path.write_bytes(path.read_bytes() + line.encode("utf-8"))


def test_other_paths_are_not_handled(ws: Path) -> None:
    for path in ("/api/requirementsx/a/evidence/approve", "/api/environments"):
        handled, status, body, _headers = _post(ws, path, {})
        assert handled is False
        assert status is None
        assert body is None


def test_an_unknown_route_is_404(ws: Path) -> None:
    paths = (
        "/api/requirements",
        "/api/requirements/alpha:M1E7",
        "/api/requirements/alpha:M1E7/evidence",
        "/api/requirements/alpha:M1E7/evidence/approve/more",
        "/api/requirements/alpha:M1E7/plan/approve",
    )
    for path in paths:
        _handled, status, body, _headers = _post(ws, path, {})
        assert status == 404
        assert body["error"] == "not_found"
        assert body["detail"] == "No requirements resource exists at this path."
    _nothing_written(ws)


def test_an_invalid_key_is_400(ws: Path) -> None:
    _handled, status, body, _headers = _post(ws, "/api/requirements/M1E7/evidence/approve", {})
    assert status == 400
    assert body["error"] == "invalid_key"
    assert body["detail"] == "Invalid requirement key 'M1E7'."


def test_the_key_may_be_percent_encoded_and_lower_case(ws: Path) -> None:
    _handled, status, body, _headers = _post(
        ws, "/api/requirements/alpha%3Am1e7/evidence/approve", _evidence(ws)
    )
    assert status == 200
    assert body["ok"] is True


def test_a_client_that_may_not_act_is_refused_first(ws: Path) -> None:
    _handled, status, body, _headers = _post(
        ws,
        "/api/requirements/gamma:M1E1/evidence/approve",
        {},
        key=None,
        client_allowed=False,
    )
    assert status == 403
    assert body["error"] == "allowed_from_loopback_or_lenses_allow_actions"
    assert body["detail"] == (
        "Actions are accepted from the computer that runs Lenses, "
        "or from anywhere when LENSES_ALLOW_ACTIONS is set."
    )


def test_an_unknown_repository_is_404_before_the_key_is_checked(ws: Path) -> None:
    _handled, status, body, _headers = _post(
        ws, "/api/requirements/gamma:M1E1/evidence/approve", {}, key=None
    )
    assert status == 404
    assert body["error"] == "requirement_not_found"
    assert body["detail"] == "No requirements repository is named gamma."


def test_an_unreadable_repository_is_answered_like_a_missing_one(ws: Path) -> None:
    _enforce(ws)
    caller = _caller(ws, "mel")
    _handled, _status, beta, _headers = _post(
        ws, "/api/requirements/beta:M1E1/evidence/approve", {}, access_for=caller
    )
    _handled, _status, gamma, _headers = _post(
        ws, "/api/requirements/gamma:M1E1/evidence/approve", {}, access_for=caller
    )
    beta["detail"] = str(beta["detail"]).replace("beta", "gamma")
    assert beta == gamma
    _nothing_written(ws)


def test_a_viewer_is_403_read_only(ws: Path) -> None:
    _enforce(ws)
    _handled, status, body, _headers = _post(
        ws, APPROVE, _evidence(ws), access_for=_caller(ws, "vera")
    )
    assert status == 403
    assert body["error"] == "read_only"
    _nothing_written(ws)


def test_no_session_is_404_when_access_is_enforced(ws: Path) -> None:
    _enforce(ws)
    _handled, status, body, _headers = _post(ws, APPROVE, _evidence(ws), access_for=_caller(ws, None))
    assert status == 404
    assert body["error"] == "requirement_not_found"


def test_a_missing_key_is_400(ws: Path) -> None:
    evidence = _evidence(ws)
    for value in (None, ""):
        _handled, status, body, _headers = _post(ws, APPROVE, evidence, key=value)
        assert status == 400
        assert body["error"] == "idempotency_key_required"
    _nothing_written(ws)


def test_a_malformed_key_is_400(ws: Path) -> None:
    evidence = _evidence(ws)
    for value in ("short", "has a space in it"):
        _handled, status, body, _headers = _post(ws, APPROVE, evidence, key=value)
        assert status == 400
        assert body["error"] == "invalid_idempotency_key"
    _nothing_written(ws)


def test_approving_evidence_answers_the_fresh_record(ws: Path) -> None:
    _handled, status, body, headers = _post(ws, APPROVE, _evidence(ws))
    assert status == 200
    assert body["ok"] is True
    assert body["phase"] == "release"
    assert body["state"] == "release_ready"
    assert len(body["approvals"]) == 1
    approval = body["approvals"][0]
    assert approval["kind"] == "evidence"
    assert approval["valid"] is True
    assert approval["actor"] == _ACTOR
    assert headers == {}
    events = read_events(ws, "alpha:M1E7")
    assert len(events) == 1
    assert events[0]["type"] == "evidence.approved"
    assert events[0]["idempotency_key"] == "idem-key-0001"
    assert "idem-key-0001" not in json.dumps(body)


def test_the_actor_is_the_session_login(ws: Path) -> None:
    _enforce(ws)
    _handled, status, body, _headers = _post(ws, APPROVE, _evidence(ws), access_for=_caller(ws, "mel"))
    assert status == 200
    assert body["approvals"][0]["actor"] == "mel"


def test_a_stale_revision_is_409_and_writes_no_event(ws: Path) -> None:
    evidence = _evidence(ws)
    evidence["plan_revision"] = "0" * 16
    _handled, status, body, _headers = _post(ws, APPROVE, evidence)
    assert status == 409
    assert body["error"] == "stale_revision"
    assert "current" in body
    assert not ledger_path(ws, "alpha:M1E7").exists()


def test_a_missing_field_is_400(ws: Path) -> None:
    _handled, status, body, _headers = _post(ws, APPROVE, {}, key="idem-key-0001")
    assert status == 400
    assert body["error"] == "missing_revision"
    evidence = _evidence(ws)
    del evidence["run_id"]
    _handled, status, body, _headers = _post(ws, APPROVE, evidence, key="idem-key-0002")
    assert status == 400
    assert body["error"] == "missing_evidence"


def test_an_action_that_is_not_available_is_409(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    body = {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
        "run_id": "any-run",
        "commit": "any-commit",
    }
    _handled, status, payload, _headers = _post(
        ws, "/api/requirements/alpha:M1E3/evidence/approve", body, key="idem-key-m1e3"
    )
    assert status == 409
    assert payload["error"] == "action_not_available"
    assert payload["next_action"]["id"] == "plan.approve"


def test_an_unknown_requirement_of_a_known_repository_is_404(ws: Path) -> None:
    _handled, status, body, _headers = _post(ws, "/api/requirements/alpha:M9E9/evidence/approve", {})
    assert status == 404
    assert body["error"] == "requirement_not_found"


def test_the_same_request_is_replayed_and_runs_once(ws: Path) -> None:
    evidence = _evidence(ws)
    _handled, status, body, _headers = _post(ws, APPROVE, evidence)
    _handled, status2, body2, headers2 = _post(ws, APPROVE, evidence)
    assert status2 == status
    assert body2 == body
    assert headers2 == {"Idempotent-Replay": "true"}
    assert len(read_events(ws, "alpha:M1E7")) == 1


def test_a_replay_is_the_stored_answer_even_after_a_change(ws: Path) -> None:
    evidence = _evidence(ws)
    _handled, _status, body, _headers = _post(ws, APPROVE, evidence)
    _append(ws / _PROPOSAL, "\nA later sentence.\n")
    _handled, status, replay, headers = _post(ws, APPROVE, evidence)
    assert status == 200
    assert replay == body
    assert replay["state"] == "release_ready"
    assert headers == {"Idempotent-Replay": "true"}
    assert build_requirement_record(ws, "alpha:M1E7")["state"] == "in_review"


def test_the_same_key_with_another_body_is_422(ws: Path) -> None:
    evidence = _evidence(ws)
    _post(ws, APPROVE, evidence)
    other = {**evidence, "commit": evidence["commit"] + "x"}
    _handled, status, body, _headers = _post(ws, APPROVE, other)
    assert status == 422
    assert body["error"] == "idempotency_key_reused"
    assert len(read_events(ws, "alpha:M1E7")) == 1


def test_the_same_key_from_another_actor_is_422(ws: Path) -> None:
    _enforce(ws)
    evidence = _evidence(ws)
    _handled, status, _body, _headers = _post(ws, APPROVE, evidence, access_for=_caller(ws, "mel"))
    assert status == 200
    _handled, status, body, _headers = _post(ws, APPROVE, evidence, access_for=_caller(ws, "root"))
    assert status == 422
    assert body["error"] == "idempotency_key_reused"


def test_the_same_key_for_another_requirement_is_422(ws: Path) -> None:
    evidence = _evidence(ws)
    _post(ws, APPROVE, evidence)
    _handled, status, body, _headers = _post(
        ws, "/api/requirements/alpha:M1E3/evidence/approve", evidence
    )
    assert status == 422
    assert body["error"] == "idempotency_key_reused"


def test_a_refusal_is_replayed_too(ws: Path) -> None:
    evidence = _evidence(ws)
    evidence["plan_revision"] = "0" * 16
    _handled, status, body, _headers = _post(ws, APPROVE, evidence)
    assert status == 409
    assert body["error"] == "stale_revision"
    _handled, status2, body2, headers = _post(ws, APPROVE, evidence)
    assert status2 == 409
    assert body2 == body
    assert headers == {"Idempotent-Replay": "true"}


def test_a_new_key_after_the_approval_is_refused(ws: Path) -> None:
    evidence = _evidence(ws)
    _post(ws, APPROVE, evidence, key="idem-key-0001")
    _handled, status, body, _headers = _post(ws, APPROVE, evidence, key="idem-key-0002")
    assert status == 409
    assert body["error"] == "action_not_available"
    assert body["next_action"]["id"] == "release"
    assert len(read_events(ws, "alpha:M1E7")) == 1


def test_the_ledger_is_the_last_word(ws: Path) -> None:
    evidence = _evidence(ws)
    _post(ws, APPROVE, evidence)
    shutil.rmtree(ws / ".lenses-local" / "requirements-idempotency")
    _handled, status, body, headers = _post(ws, APPROVE, evidence)
    assert status == 200
    assert headers == {"Idempotent-Replay": "true"}
    assert body["state"] == "release_ready"
    assert len(read_events(ws, "alpha:M1E7")) == 1


def test_a_second_approval_keeps_the_first_in_the_ledger(ws: Path) -> None:
    _post(ws, APPROVE, _evidence(ws), key="idem-key-0001")
    ledger = ledger_path(ws, "alpha:M1E7")
    first = ledger.read_bytes()
    _append(ws / _PROPOSAL, "\nA later sentence.\n")
    _handled, status, body, _headers = _post(ws, APPROVE, _evidence(ws), key="idem-key-0002")
    assert status == 200
    assert ledger.read_bytes().startswith(first)
    assert [row["valid"] for row in body["approvals"]] == [False, True]


def test_an_unexpected_error_is_500_without_the_message_and_is_not_stored(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    evidence = _evidence(ws)

    def boom(*_args: object, **_kwargs: object) -> dict:
        raise RuntimeError("secret /home/x")

    target = "lenses.requirements.mutations.build_requirement_record"
    monkeypatch.setattr(target, boom)
    _handled, status, body, _headers = _post(ws, APPROVE, evidence)
    assert status == 500
    assert body["error"] == "mutation_failed"
    assert body["detail"] == "RuntimeError"
    assert "secret" not in json.dumps(body)
    assert not store_path(ws, "idem-key-0001").exists()
    # Put back this one name only; monkeypatch.undo() would also drop the fixture's patches.
    monkeypatch.setattr(target, build_requirement_record)
    _handled, status, body, headers = _post(ws, APPROVE, evidence)
    assert status == 200
    assert body["ok"] is True
    assert headers == {}


def test_requests_at_once_with_different_keys_approve_once(ws: Path) -> None:
    """F-D-001: the check of the next action and the append are one step per requirement."""
    evidence = _evidence(ws)
    callers = 5
    start = threading.Barrier(callers)
    answers: list[tuple[int, dict]] = []
    guard = threading.Lock()

    def approve(index: int) -> None:
        start.wait(timeout=10)
        _handled, status, body, _headers = _post(ws, APPROVE, evidence, key=f"idem-race-{index:04d}")
        with guard:
            answers.append((status, body))

    threads = [threading.Thread(target=approve, args=(index,)) for index in range(callers)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert len(answers) == callers
    assert sorted(status for status, _body in answers) == [200, 409, 409, 409, 409]
    for status, body in answers:
        if status == 409:
            assert body["error"] == "action_not_available"
            assert body["next_action"]["id"] == "release"
    assert len(read_events(ws, "alpha:M1E7")) == 1


def test_a_caller_without_a_name_is_403_sign_in_required(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """F-D-003: a remote client let in by LENSES_ALLOW_ACTIONS, on an open workspace, with no session."""
    monkeypatch.setenv("LENSES_ALLOW_ACTIONS", "1")
    evidence = _evidence(ws)
    _handled, status, body, _headers = _post(
        ws, APPROVE, evidence, access_for=_caller(ws, None, ip="10.0.0.5")
    )
    assert status == 403
    assert body["error"] == "sign_in_required"
    assert body["detail"]
    _nothing_written(ws)


def test_an_answer_is_sent_once_even_when_sending_fails(ws: Path) -> None:
    """F-D-002: a connection that closes while the answer is written gets no second answer."""
    calls: list[int] = []

    def send(status: int, payload: dict, extra_headers: dict | None = None) -> None:
        calls.append(status)
        raise BrokenPipeError("client went away")

    with pytest.raises(BrokenPipeError):
        handle_requirements_post(
            workspace_root=ws,
            post_path=APPROVE,
            body=_evidence(ws),
            idempotency_key="idem-key-0001",
            access_for=open_access(),
            client_allowed=True,
            send_json=send,
        )
    assert calls == [200]
    assert len(read_events(ws, "alpha:M1E7")) == 1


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


def _http_post(
    port: int,
    path: str,
    body: dict,
    *,
    key: str | None = None,
    sid: str | None = None,
    raw: bytes | None = None,
) -> tuple[int, dict, dict]:
    connection = HTTPConnection("127.0.0.1", port)
    headers = {"Content-Type": "application/json"}
    if key is not None:
        headers["Idempotency-Key"] = key
    if sid is not None:
        headers["Cookie"] = f"lenses_session={sid}"
    payload = raw if raw is not None else json.dumps(body).encode("utf-8")
    connection.request("POST", path, body=payload, headers=headers)
    response = connection.getresponse()
    raw_body = response.read().decode("utf-8")
    status = response.status
    response_headers = dict(response.getheaders())
    connection.close()
    try:
        parsed = json.loads(raw_body) if raw_body else {}
    except json.JSONDecodeError:
        parsed = {"_raw": raw_body}
    return status, parsed if isinstance(parsed, dict) else {}, response_headers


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


def _header(headers: dict, name: str) -> str | None:
    wanted = name.lower()
    for key, value in headers.items():
        if key.lower() == wanted:
            return value
    return None


def test_http_approve_then_replay(requirements_http_server: tuple) -> None:
    port, wr, _handler = requirements_http_server
    evidence = _evidence(wr)
    status, _body, _headers = _http_post(port, APPROVE, evidence, key="idem-key-0001")
    assert status == 200
    status, _body, headers = _http_post(port, APPROVE, evidence, key="idem-key-0001")
    assert status == 200
    assert _header(headers, "Idempotent-Replay") == "true"
    get_status, record = _get(port, "/api/requirements/alpha%3AM1E7")
    assert get_status == 200
    assert record["state"] == "release_ready"


def test_http_without_the_header_is_400_and_writes_nothing(requirements_http_server: tuple) -> None:
    port, wr, _handler = requirements_http_server
    status, body, _headers = _http_post(port, APPROVE, _evidence(wr))
    assert status == 400
    assert body["error"] == "idempotency_key_required"
    _nothing_written(wr)


def test_http_a_viewer_is_403(requirements_http_server: tuple) -> None:
    port, wr, handler = requirements_http_server
    _enforce(wr)
    sid = handler.session_manager.create_session("vera")
    status, body, _headers = _http_post(port, APPROVE, _evidence(wr), key="idem-key-0001", sid=sid)
    assert status == 403
    assert body["error"] == "read_only"


def test_http_no_session_is_404_when_enforced(requirements_http_server: tuple) -> None:
    port, wr, _handler = requirements_http_server
    _enforce(wr)
    status, body, _headers = _http_post(port, APPROVE, {}, key="idem-key-0001")
    assert status == 404
    assert body["error"] == "requirement_not_found"


def test_http_a_member_approves_as_themselves(requirements_http_server: tuple) -> None:
    port, wr, handler = requirements_http_server
    _enforce(wr)
    sid = handler.session_manager.create_session("mel")
    status, body, _headers = _http_post(port, APPROVE, _evidence(wr), key="idem-key-0001", sid=sid)
    assert status == 200
    assert body["approvals"][0]["actor"] == "mel"


def test_http_an_unknown_route_is_404_json(requirements_http_server: tuple) -> None:
    port, _wr, _handler = requirements_http_server
    status, body, _headers = _http_post(
        port, "/api/requirements/alpha%3AM1E7/nope", {}, key="idem-key-0001"
    )
    assert status == 404
    assert body["error"] == "not_found"


def test_http_a_body_that_is_not_json_is_400(requirements_http_server: tuple) -> None:
    port, _wr, _handler = requirements_http_server
    status, body, _headers = _http_post(port, APPROVE, {}, key="idem-key-0001", raw=b"not json")
    assert status == 400
    assert body["error"] == "missing_revision"


def test_http_the_list_is_still_served(requirements_http_server: tuple) -> None:
    port, _wr, _handler = requirements_http_server
    status, body = _get(port, "/api/requirements")
    assert status == 200
    assert body["ok"] is True
