"""Record that a reply was prepared or copied. Sending stays with Element."""

from __future__ import annotations

from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import open_access
from lenses.requirements.ledger import read_events
from lenses.requirements.mutations import handle_requirements_post

_EVENT = "/api/requirements/{key}/element/event"
_CHARGE = Path("alpha") / "forge" / "charge.md"
_RESULT = Path(".lenses-local") / "epic-runs" / "epic-m1e7" / "workcell-result.json"
_INVALID_KIND = (
    "Lenses records only that a reply was prepared or copied. "
    "Sending and acknowledgement come from Element."
)
_INVALID_CORRELATION = "The correlation id is one line of up to 128 characters."
_NO_RUN = "This requirement has no run to attach the reply to."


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


def _event(
    ws: Path,
    key: str,
    kind: str,
    correlation_id: str,
    *,
    idempotency_key: str = "idem-key-0001",
):
    return _post(
        ws,
        _EVENT.format(key=key),
        {"kind": kind, "correlation_id": correlation_id},
        key=idempotency_key,
    )


def _of_type(ws: Path, key: str, event_type: str) -> list[dict]:
    return [event for event in read_events(ws, key) if event["type"] == event_type]


def test_preparing_a_reply_records_the_event_and_stays_in_review(ws: Path) -> None:
    charge = (ws / _CHARGE).read_bytes()
    result = (ws / _RESULT).read_bytes()
    _handled, status, body, _headers = _event(ws, "alpha:M1E7", "prepared", "corr-1")
    assert status == 200
    assert body["column"] == "verify"
    assert body["phase"] == "review"
    assert body["state"] == "in_review"
    assert body["next_action"]["id"] == "evidence.approve"
    events = _of_type(ws, "alpha:M1E7", "element.prepared")
    assert len(events) == 1
    event = events[0]
    assert event["run_id"] == "run-epic-m1e7-1"
    assert event["correlation_id"] == "corr-1"
    assert event["payload"] == {}
    assert event["requirement_revision"] == body["requirement_revision"]
    assert event["plan_revision"] == body["plan_revision"]
    assert (ws / _CHARGE).read_bytes() == charge
    assert (ws / _RESULT).read_bytes() == result


def test_copying_a_reply_records_the_event(ws: Path) -> None:
    _handled, status, _body, _headers = _event(ws, "alpha:M1E7", "copied", "corr-2")
    assert status == 200
    events = _of_type(ws, "alpha:M1E7", "element.copied")
    assert len(events) == 1
    assert events[0]["correlation_id"] == "corr-2"


def test_sent_and_acknowledged_are_refused(ws: Path) -> None:
    for index, kind in enumerate(("sent", "acknowledged"), start=1):
        _handled, status, body, _headers = _event(
            ws, "alpha:M1E7", kind, "corr-1", idempotency_key=f"idem-key-000{index}"
        )
        assert status == 400
        assert body["error"] == "invalid_element_event"
        assert body["detail"] == _INVALID_KIND
    assert _of_type(ws, "alpha:M1E7", "element.sent") == []
    assert _of_type(ws, "alpha:M1E7", "element.acknowledged") == []


def test_a_correlation_id_must_be_one_short_line(ws: Path) -> None:
    bad = ("", "a\nb", "x" * 129)
    for index, correlation_id in enumerate(bad, start=1):
        _handled, status, body, _headers = _event(
            ws,
            "alpha:M1E7",
            "prepared",
            correlation_id,
            idempotency_key=f"idem-key-000{index}",
        )
        assert status == 400
        assert body["error"] == "invalid_correlation"
        assert body["detail"] == _INVALID_CORRELATION
    assert _of_type(ws, "alpha:M1E7", "element.prepared") == []


def test_a_requirement_with_no_run_is_refused(ws: Path) -> None:
    _handled, status, body, _headers = _event(ws, "alpha:M1E1", "prepared", "corr-1")
    assert status == 409
    assert body["error"] == "no_run"
    assert body["detail"] == _NO_RUN
    assert _of_type(ws, "alpha:M1E1", "element.prepared") == []
