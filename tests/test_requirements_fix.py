"""Request a fix: keep the failed result and start a pending repair run."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.forge_spine import parse_charge_epics
from lenses.requirements.access import open_access
from lenses.requirements.ledger import read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.record import build_requirement_record

_FIX = "/api/requirements/alpha:M1E6/fix"
_ALPHA_CHARGE = Path("alpha/forge/charge.md")
_ALPHA_RUN = Path(".lenses-local") / "epic-runs" / "epic-m1e6"
_BETA_RUN = Path(".lenses-local") / "epic-runs" / "beta-m1e2"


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
    """Replace the starter so requesting a fix does not start a thread."""
    calls: list[str] = []

    def fake(_workspace_root: Path, change_slug: str) -> None:
        calls.append(change_slug)

    monkeypatch.setattr(
        "lenses.requirements.actions.start_workcell",
        fake,
        raising=False,
    )
    return calls


def _charge_status(ws: Path, charge: Path, epic_id: str) -> str:
    text = (ws / charge).read_text(encoding="utf-8")
    rows = [row for row in parse_charge_epics(text) if row["epic_id"] == epic_id]
    assert len(rows) == 1
    return str(rows[0]["status"])


def test_requesting_a_fix_keeps_the_failed_result(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _capture_starter(monkeypatch)
    result_path = ws / _ALPHA_RUN / "workcell-result.json"
    original = result_path.read_bytes()
    record = build_requirement_record(ws, "alpha:M1E6")
    _handled, status, body, _headers = _post(ws, _FIX, _revisions(record))
    assert status == 200
    assert body["state"] == "running"
    assert body["run"]["verdict"] == "pending"
    assert body["run"]["run_id"] == "run-epic-m1e6-2"
    prev = ws / _ALPHA_RUN / "workcell-result.prev.json"
    assert prev.read_bytes() == original
    assert not result_path.is_file()
    request = json.loads((ws / _ALPHA_RUN / "workcell-request.json").read_text(encoding="utf-8"))
    assert request["forge_run_id"] == "run-epic-m1e6-2"
    assert request["launch_pack"]["repair_of"] == "run-epic-m1e6-1"
    events = [event for event in read_events(ws, "alpha:M1E6") if event["type"] == "fix.requested"]
    assert len(events) == 1
    assert events[0]["run_id"] == "run-epic-m1e6-2"
    assert events[0]["correlation_id"] == "run-epic-m1e6-2"
    assert events[0]["payload"] == {
        "repair_of": "run-epic-m1e6-1",
        "change_slug": "epic-m1e6",
    }
    assert _charge_status(ws, _ALPHA_CHARGE, "M1E6") == "in progress"
    assert calls == ["epic-m1e6"]


def test_a_dirty_repository_is_not_fixed(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _capture_starter(monkeypatch)
    record = build_requirement_record(ws, "beta:M1E2")
    _handled, status, body, _headers = _post(
        ws,
        "/api/requirements/beta:M1E2/fix",
        _revisions(record),
    )
    assert status == 409
    assert body["error"] == "action_not_available"
    assert not (ws / _BETA_RUN / "workcell-result.json").is_file()
    assert calls == []
    assert not (ws / _BETA_RUN / "workcell-result.prev.json").is_file()
