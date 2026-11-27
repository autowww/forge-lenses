"""Refresh documentation: record the request and start the refresh off the request thread."""

from __future__ import annotations

from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import open_access
from lenses.requirements.ledger import read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.record import build_requirement_record

_REFRESH = "/api/requirements/{key}/docs/refresh"


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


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


def _revisions(record: dict) -> dict:
    return {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
    }


def _capture_starter(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Replace the starter so requesting a refresh does not start a thread."""
    calls: list[str] = []

    def fake(
        _workspace_root: Path,
        _repo: str,
        _wbs_rel: str,
        _epic_id: str,
        change_slug: str,
    ) -> None:
        calls.append(change_slug)

    monkeypatch.setattr(
        "lenses.requirements.actions.start_docs_refresh",
        fake,
        raising=False,
    )
    return calls


def _refresh_events(ws: Path, key: str) -> list[dict]:
    return [event for event in read_events(ws, key) if event["type"] == "docs.refresh_requested"]


def test_refreshing_docs_records_the_request_and_stays_stale(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _capture_starter(monkeypatch)
    record = build_requirement_record(ws, "beta:M1E3")
    _handled, status, body, _headers = _post(ws, _REFRESH.format(key="beta:M1E3"), _revisions(record))
    assert status == 200
    assert body["state"] == "docs_stale"
    events = _refresh_events(ws, "beta:M1E3")
    assert len(events) == 1
    assert events[0]["payload"] == {"change_slug": "beta-m1e3", "shells": ["flsw"]}
    assert calls == ["beta-m1e3"]


def test_a_missing_refresh_script_writes_nothing(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _capture_starter(monkeypatch)

    def missing(_workspace_root: Path) -> None:
        return None

    monkeypatch.setattr(
        "lenses.requirements.actions.refresh_script_path",
        missing,
        raising=False,
    )
    record = build_requirement_record(ws, "beta:M1E3")
    _handled, status, body, _headers = _post(ws, _REFRESH.format(key="beta:M1E3"), _revisions(record))
    assert status == 409
    assert body["error"] == "refresh_script_missing"
    assert calls == []
    assert _refresh_events(ws, "beta:M1E3") == []


def test_refresh_is_refused_when_it_is_not_the_next_action(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls = _capture_starter(monkeypatch)
    record = build_requirement_record(ws, "alpha:M1E1")
    _handled, status, body, _headers = _post(ws, _REFRESH.format(key="alpha:M1E1"), _revisions(record))
    assert status == 409
    assert body["error"] == "action_not_available"
    assert calls == []
