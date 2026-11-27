"""Request a plan and approve it."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.forge_spine import parse_charge_epics
from lenses.requirements.access import open_access
from lenses.requirements.ledger import ledger_path, read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.phase import resolve_next_action
from lenses.requirements.record import build_requirement_record

_PASS = "Evidence can be approved only for a run that passed."
_COMMIT = "The run did not report a commit, so its evidence cannot be bound."
_WIKI = "| docs/guide.md | none | no handbook side |"
_WBS = Path("alpha/docs/requirements/WBS.md")
_CHARGE = Path("alpha/forge/charge.md")
_M1E3_SPEC = Path("alpha/openspec/changes/epic-m1e3/specs/capability/spec.md")
_M1E7_RESULT = Path(".lenses-local") / "epic-runs" / "epic-m1e7" / "workcell-result.json"
_REQUEST = "/api/requirements/alpha:M1E1/plan/request"
_APPROVE = "/api/requirements/alpha:M1E3/plan/approve"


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


def _m1e3_rows(ws: Path) -> list[dict]:
    text = (ws / _CHARGE).read_text(encoding="utf-8")
    return [row for row in parse_charge_epics(text) if row["epic_id"] == "M1E3"]


def test_requesting_a_plan_moves_a_draft_to_approval(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E1")
    _handled, status, body, _headers = _post(ws, _REQUEST, _revisions(record))
    assert status == 200
    assert body["column"] == "ready"
    assert body["state"] == "awaiting_approval"
    assert body["change_slug"] == "epic-m1e1"
    assert body["next_action"]["id"] == "plan.approve"
    assert body["next_action"]["enabled"] is True
    change = ws / "alpha" / "openspec" / "changes" / "epic-m1e1"
    proposal = (change / "proposal.md").read_text(encoding="utf-8")
    assert "M1E1" in proposal
    assert _WIKI in proposal
    spec = (change / "specs" / "capability" / "spec.md").read_text(encoding="utf-8")
    assert "SHALL" in spec
    tasks = (change / "tasks.md").read_text(encoding="utf-8")
    assert "- [ ] 1.1" in tasks
    events = read_events(ws, "alpha:M1E1")
    assert len(events) == 1
    event = events[0]
    assert event["type"] == "plan.requested"
    assert event["requirement_revision"] == body["requirement_revision"]
    assert event["plan_revision"] == body["plan_revision"]
    assert event["payload"] == {"change_slug": "epic-m1e1"}


def test_requesting_a_plan_is_refused_when_the_folder_exists(ws: Path) -> None:
    wbs = ws / _WBS
    before = wbs.read_bytes()
    record = build_requirement_record(ws, "alpha:M1E1")
    (ws / "alpha" / "openspec" / "changes" / "epic-m1e1").mkdir()
    _handled, status, body, _headers = _post(ws, _REQUEST, _revisions(record))
    assert status == 409
    assert body["error"] == "change_exists"
    assert wbs.read_bytes() == before
    assert not ledger_path(ws, "alpha:M1E1").is_file()


def test_the_next_action_is_checked_before_the_folder(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E4")
    _handled, status, body, _headers = _post(
        ws,
        "/api/requirements/alpha:M1E4/plan/request",
        _revisions(record),
    )
    assert status == 409
    assert body["error"] == "action_not_available"


def test_approving_a_plan_charges_the_requirement(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    _handled, status, body, _headers = _post(ws, _APPROVE, _revisions(record))
    assert status == 200
    assert body["column"] == "charged"
    assert body["state"] == "ready"
    assert body["next_action"]["id"] == "assign"
    rows = _m1e3_rows(ws)
    assert len(rows) == 1
    assert rows[0]["status"] == "planned"
    events = read_events(ws, "alpha:M1E3")
    assert len(events) == 1
    assert events[0]["type"] == "plan.approved"


def test_approving_again_after_a_plan_change_does_not_move_the_charge(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    _handled, status, _body, _headers = _post(ws, _APPROVE, _revisions(record))
    assert status == 200
    spec = ws / _M1E3_SPEC
    spec.write_bytes(spec.read_bytes() + b"\nOne more line.\n")
    fresh = build_requirement_record(ws, "alpha:M1E3")
    _handled, status, body, _headers = _post(
        ws,
        _APPROVE,
        _revisions(fresh),
        key="idem-key-0002",
    )
    assert status == 200
    rows = _m1e3_rows(ws)
    assert len(rows) == 1
    assert rows[0]["status"] == "planned"
    assert body["column"] == "charged"
    assert body["state"] == "ready"
    events = read_events(ws, "alpha:M1E3")
    assert [event["type"] for event in events] == ["plan.approved", "plan.approved"]


def test_a_stale_revision_and_a_missing_charge_write_nothing(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    stale = _revisions(record)
    stale["plan_revision"] = "not-the-revision"
    _handled, status, body, _headers = _post(ws, _APPROVE, stale)
    assert status == 409
    assert body["error"] == "stale_revision"
    assert _m1e3_rows(ws) == []
    (ws / _CHARGE).unlink()
    current = build_requirement_record(ws, "alpha:M1E3")
    _handled, status, body, _headers = _post(
        ws,
        _APPROVE,
        _revisions(current),
        key="idem-key-0002",
    )
    assert status == 409
    assert body["error"] == "charge_missing"
    assert read_events(ws, "alpha:M1E3") == []


def test_evidence_approval_waits_for_a_passing_run(ws: Path) -> None:
    failed = resolve_next_action("in_review", run_verdict="fail")
    assert failed.enabled is False
    assert failed.blocked_reason == _PASS
    no_commit = resolve_next_action("in_review", run_verdict="pass", run_commit="")
    assert no_commit.enabled is False
    assert no_commit.blocked_reason == _COMMIT
    passed = resolve_next_action("in_review", run_verdict="pass", run_commit="abc123")
    assert passed.enabled is True
    record = build_requirement_record(ws, "alpha:M1E7")
    assert record["next_action"]["id"] == "evidence.approve"
    assert record["next_action"]["enabled"] is True
    result_path = ws / _M1E7_RESULT
    stored = json.loads(result_path.read_text(encoding="utf-8"))
    stored["ok"] = False
    result_path.write_text(json.dumps(stored), encoding="utf-8")
    fresh = build_requirement_record(ws, "alpha:M1E7")
    assert fresh["next_action"]["id"] == "evidence.approve"
    assert fresh["next_action"]["enabled"] is False
    assert fresh["next_action"]["blocked_reason"] == _PASS
