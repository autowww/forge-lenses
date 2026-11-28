"""POST /api/requirements creates one Epic in the repository WBS."""

from __future__ import annotations

import json
import threading
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import resolve_access
from lenses.requirements.idempotency import store_path
from lenses.requirements.ledger import read_events
from lenses.requirements.create import _insert
from lenses.requirements.mutations import handle_requirements_post

_ACTOR = "local-dev@lenses.loopback"
_CREATE = "/api/requirements"
_KEY = "idem-key-0001"
_TITLE = "Notify on failure"
_OUTCOME = "Operators hear about a failed run."
_CRITERIA = ["The owner is told.", "The cause is included."]
_TITLE_DETAIL = "A requirement needs a title of one line, up to 120 characters."
_CLIENT_DETAIL = (
    "Actions are accepted from the computer that runs Lenses, "
    "or from anywhere when LENSES_ALLOW_ACTIONS is set."
)

_POLICY = {
    "version": 1,
    "policy_enabled": True,
    "bootstrap_completed": True,
    "super_admins": ["root"],
    "projects": {
        "alpha": {
            "members": {
                "vera": {"role": "viewer"},
            }
        },
    },
}

_GAMMA_WBS = (
    "# Gamma\n"
    "\n"
    "## Milestone M1\n"
    "\n"
    "First release.\n"
    "\n"
    "#### Epic: M1E3 — Keep the lights on\n"
    "\n"
    "Outcome: lights stay on.\n"
    "\n"
    "## Milestone M2\n"
    "\n"
    "Second release.\n"
)

_NO_MILESTONE_WBS = "# Notes\n\nA repository with no milestone heading.\n"

_SPARK_WBS = "# Spark\n\n## Milestone M1\n\nJust a WBS.\n"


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
    key: str | None = _KEY,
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
        access_for=access_for if access_for is not None else _open(),
        client_allowed=client_allowed,
        send_json=send,
    )
    if "row" not in sent:
        return handled, None, None, {}
    status, payload, headers = sent["row"]
    return handled, status, payload, headers


def _open():
    from lenses.requirements.access import open_access

    return open_access()


def _body(
    repo: str = "alpha",
    title: str = _TITLE,
    outcome: str = _OUTCOME,
    criteria: list[str] | None = None,
) -> dict:
    return {
        "repo": repo,
        "title": title,
        "outcome": outcome,
        "criteria": list(_CRITERIA if criteria is None else criteria),
    }


def _wbs(ws: Path, repo: str = "alpha") -> Path:
    return ws / repo / "docs" / "requirements" / "WBS.md"


def _write_wbs(ws: Path, repo: str, text: str, *, epic: bool) -> Path:
    path = _wbs(ws, repo)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))
    if epic:
        config = ws / repo / "openspec" / "config.yaml"
        config.parent.mkdir(parents=True, exist_ok=True)
        config.write_text("schema: forge-sdlc\n", encoding="utf-8")
    return path


def _preserved_prefix(before: bytes) -> bytes:
    if before.endswith(b"\n"):
        return before[:-1]
    return before


def test_creating_a_requirement_appends_the_next_epic(ws: Path) -> None:
    path = _wbs(ws)
    before = path.read_bytes()
    _handled, status, body, headers = _post(ws, _CREATE, _body())
    assert status == 200
    assert headers == {}
    assert body["ok"] is True
    assert body["key"] == "alpha:M1E9"
    assert body["column"] == "intent"
    assert body["phase"] == "define"
    assert body["state"] == "draft"
    assert body["title"] == "Notify on failure"
    assert body["plan_revision"] == ""
    assert body["outcome"] == ""
    assert body["next_action"]["id"] == "plan.request"
    assert body["next_action"]["enabled"] is True
    after = path.read_bytes()
    assert after.startswith(_preserved_prefix(before))
    text = after.decode("utf-8")
    assert "#### Epic: M1E9 — Notify on failure" in text
    assert f"Outcome: {_OUTCOME}" in text
    assert "- The owner is told." in text
    assert "- The cause is included." in text
    assert text.count("#### Epic: M1E1") == 1
    events = read_events(ws, "alpha:M1E9")
    assert len(events) == 1
    event = events[0]
    assert event["type"] == "requirement.created"
    assert event["actor"] == _ACTOR
    assert event["seq"] == 1
    assert event["plan_revision"] == ""
    assert event["requirement_revision"] == body["requirement_revision"]
    assert event["payload"] == {"title": _TITLE, "outcome": _OUTCOME, "criteria": _CRITERIA}


def test_the_new_epic_lands_in_the_highest_milestone(ws: Path) -> None:
    path = _write_wbs(ws, "gamma", _GAMMA_WBS, epic=True)
    before = path.read_bytes()
    _handled, status, body, _headers = _post(
        ws,
        _CREATE,
        _body(repo="gamma", title="Extend the second release", outcome="M2 grows.", criteria=["M2 lists it."]),
    )
    assert status == 200
    assert body["key"] == "gamma:M2E1"
    after = path.read_bytes()
    assert after.startswith(_preserved_prefix(before))
    assert b"## Milestone M1" in after
    assert after.index(b"## Milestone M2") < after.index(b"Epic: M2E1")
    assert after.index(b"Second release.") < after.index(b"Epic: M2E1")


def test_a_wbs_without_a_milestone_gains_m1e1(ws: Path) -> None:
    path = _write_wbs(ws, "delta", _NO_MILESTONE_WBS, epic=True)
    _handled, status, body, _headers = _post(
        ws,
        _CREATE,
        _body(repo="delta", title="Start the first milestone", outcome="Work has a home.", criteria=["M1 exists."]),
    )
    assert status == 200
    assert body["key"] == "delta:M1E1"
    text = path.read_text(encoding="utf-8")
    assert "## Milestone M1" in text
    assert "Epic: M1E1" in text


def test_a_repository_that_is_not_epic_is_refused(ws: Path) -> None:
    path = _write_wbs(ws, "spark", _SPARK_WBS, epic=False)
    before = path.read_bytes()
    _handled, status, body, _headers = _post(
        ws,
        _CREATE,
        _body(repo="spark", title="Do not add this", outcome="Spark stays put.", criteria=["Nothing is written."]),
    )
    assert status == 409
    assert body["error"] == "repository_not_epic"
    assert body["detail"] == (
        "This repository does not use the Epic execution profile, so a requirement cannot be added to it."
    )
    assert path.read_bytes() == before


def test_missing_and_invalid_fields_write_nothing(ws: Path) -> None:
    before = _wbs(ws).read_bytes()
    store = ws / ".lenses-local" / "requirements-idempotency"
    _handled, status, body, _headers = _post(
        ws,
        _CREATE,
        {"title": _TITLE, "outcome": _OUTCOME, "criteria": _CRITERIA},
        key=None,
    )
    assert status == 400
    assert body["error"] == "missing_repository"
    assert body["detail"] == "Name the repository this requirement belongs to."
    assert not store.exists()

    _handled, status, body, _headers = _post(ws, _CREATE, _body(repo="missing"))
    assert status == 404
    assert body["error"] == "requirement_not_found"
    assert body["detail"] == "No requirements repository is named missing."
    assert not store.exists()

    _handled, status, body, _headers = _post(ws, _CREATE, _body(title="   "))
    assert status == 400
    assert body["error"] == "invalid_title"
    assert body["detail"] == _TITLE_DETAIL
    assert _wbs(ws).read_bytes() == before
    assert store_path(ws, _KEY).is_file()


def test_a_caller_who_cannot_mutate_creates_nothing(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    before = _wbs(ws).read_bytes()
    _enforce(ws)
    _handled, status, body, _headers = _post(ws, _CREATE, _body(), access_for=_caller(ws, "vera"))
    assert status == 403
    assert body["error"] == "read_only"
    assert _wbs(ws).read_bytes() == before

    (ws / ".lenses-local" / "lenses-access.json").unlink()
    monkeypatch.setenv("LENSES_ALLOW_ACTIONS", "1")
    _handled, status, body, _headers = _post(
        ws, _CREATE, _body(), access_for=_caller(ws, None, ip="10.0.0.5")
    )
    assert status == 403
    assert body["error"] == "sign_in_required"
    assert _wbs(ws).read_bytes() == before

    _handled, status, body, _headers = _post(
        ws, _CREATE, _body(repo="missing"), key=None, client_allowed=False
    )
    assert status == 403
    assert body["error"] == "allowed_from_loopback_or_lenses_allow_actions"
    assert body["detail"] == _CLIENT_DETAIL
    assert _wbs(ws).read_bytes() == before


def test_the_same_key_creates_one_requirement(ws: Path) -> None:
    first_handled, first_status, first_body, first_headers = _post(ws, _CREATE, _body())
    second_handled, second_status, second_body, second_headers = _post(ws, _CREATE, _body())
    assert first_handled is True
    assert first_status == 200
    assert first_headers == {}
    assert second_status == 200
    assert second_body["key"] == first_body["key"] == "alpha:M1E9"
    assert second_headers.get("Idempotent-Replay") == "true"
    text = _wbs(ws).read_text(encoding="utf-8")
    assert text.count("#### Epic: M1E9 — Notify on failure") == 1


def test_the_same_key_with_another_body_is_422(ws: Path) -> None:
    _handled, status, _body_out, _headers = _post(ws, _CREATE, _body())
    assert status == 200
    _handled, status, body, _headers = _post(ws, _CREATE, _body(title="A different title"))
    assert status == 422
    assert body["error"] == "idempotency_key_reused"
    text = _wbs(ws).read_text(encoding="utf-8")
    assert text.count("#### Epic: M1E9 — Notify on failure") == 1
    assert "A different title" not in text


def test_a_lost_store_does_not_create_a_second_epic(ws: Path) -> None:
    _handled, status, _body_out, _headers = _post(ws, _CREATE, _body())
    assert status == 200
    store_path(ws, _KEY).unlink()
    _handled, status, body, headers = _post(ws, _CREATE, _body())
    assert status == 200
    assert body["key"] == "alpha:M1E9"
    assert headers.get("Idempotent-Replay") == "true"
    text = _wbs(ws).read_text(encoding="utf-8")
    assert text.count("#### Epic: M1E9 — Notify on failure") == 1


def test_two_creates_at_once_get_different_epic_ids(ws: Path) -> None:
    start = threading.Barrier(2)
    answers: list[tuple[int, str | None]] = []
    guard = threading.Lock()

    def create(index: int) -> None:
        start.wait(timeout=10)
        _handled, status, body, _headers = _post(
            ws,
            _CREATE,
            _body(
                title=f"Parallel title {index}",
                outcome=f"Parallel outcome {index}.",
                criteria=[f"Parallel criterion {index}."],
            ),
            key=f"idem-race-{index:04d}",
        )
        with guard:
            answers.append((status, None if body is None else body.get("key")))

    threads = [threading.Thread(target=create, args=(index,)) for index in (1, 2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert sorted(status for status, _key in answers) == [200, 200]
    assert {key for _status, key in answers} == {"alpha:M1E9", "alpha:M1E10"}


def test_an_epic_under_a_later_heading_still_advances_the_id(tmp_path: Path) -> None:
    wbs = (
        "## Milestone M9 — One place\n\n"
        "Review text.\n\n"
        "## 3. WBS hierarchy\n\n"
        "#### Epic: M9E5 — The page looks like the other Forge apps\n"
    ).encode()
    epic_id, updated = _insert(wbs, tmp_path, "forge-mlx", "Building Analytics Page", "A person can open the page.", ["The page names the model."])
    text = updated.decode()
    assert epic_id == "M9E6"
    assert "#### Epic: M9E6 — Building Analytics Page" in text
    assert "#### Epic: M9E5 — The page looks like the other Forge apps" in text
