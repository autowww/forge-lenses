"""Approval validity is computed on every read and never stored."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from clear_ui_ws import EXPECTED, build_workspace, use_file_check_validate
from lenses.requirements.approvals import (
    approvals_from,
    approve_evidence,
    approve_plan,
    evidence_is_approved,
)
from lenses.requirements.ledger import ledger_path, read_events
from lenses.requirements.read_model import build_requirements_list
from lenses.requirements.record import build_requirement_record

_REQ = "req-current"
_PLAN = "plan-current"
RUN = {
    "run_id": "run-1",
    "verdict": "pass",
    "gate": "",
    "commit": "c" * 40,
    "request_path": "",
}
_REASON_REQUIREMENT = "The requirement changed after this approval."
_REASON_PLAN = "The plan changed after this approval."
_REASON_RUN = "A different run or commit is current."
_REASON_VERDICT = "The run no longer passes."
_TEN = {
    "kind",
    "seq",
    "ts",
    "actor",
    "requirement_revision",
    "plan_revision",
    "run_id",
    "commit",
    "valid",
    "invalid_reason",
}
_M1E7_RESULT = Path(".lenses-local") / "epic-runs" / "epic-m1e7" / "workcell-result.json"
_M1E7_PROPOSAL = Path("alpha/openspec/changes/epic-m1e7/proposal.md")
_M1E7_TASKS = Path("alpha/openspec/changes/epic-m1e7/tasks.md")


def _event(**overrides: Any) -> dict[str, Any]:
    """One ledger event with the twelve stored fields."""
    event: dict[str, Any] = {
        "actor": "ada",
        "commit": "",
        "correlation_id": "",
        "idempotency_key": "idem",
        "key": "alpha:M1E7",
        "payload": {},
        "plan_revision": _PLAN,
        "requirement_revision": _REQ,
        "run_id": "",
        "seq": 1,
        "ts": "2026-11-27T00:00:00Z",
        "type": "plan.approved",
    }
    event.update(overrides)
    return event


def _rows(
    events: list[dict[str, Any]],
    *,
    requirement_revision: str = _REQ,
    plan_revision: str = _PLAN,
    run: dict[str, Any] | None = RUN,
) -> list[dict[str, Any]]:
    return approvals_from(
        events,
        requirement_revision=requirement_revision,
        plan_revision=plan_revision,
        run=run,
    )


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _approve_evidence(ws: Path, key: str) -> dict[str, Any]:
    record = build_requirement_record(ws, key)
    run = record["run"]
    return approve_evidence(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        run_id=run["run_id"],
        commit=run["commit"],
        actor="ada",
        idempotency_key="idem-secret-0001",
    )


def _item(ws: Path, key: str) -> dict[str, Any]:
    for item in build_requirements_list(ws)["requirements"]:
        if item["key"] == key:
            return item
    raise AssertionError(key)


def _append_line(path: Path, line: str) -> None:
    path.write_bytes(path.read_bytes() + line.encode("utf-8"))


def _rewrite_result(ws: Path, **fields: Any) -> None:
    path = ws / _M1E7_RESULT
    document = json.loads(path.read_text(encoding="utf-8"))
    document.update(fields)
    path.write_text(json.dumps(document, indent=2) + "\n", encoding="utf-8")


def test_rows_keep_ledger_order_and_have_exactly_the_ten_fields() -> None:
    events = [
        _event(type="plan.approved", seq=1, ts="2026-11-27T00:00:01Z", actor="ada"),
        _event(
            type="evidence.approved",
            seq=2,
            ts="2026-11-27T00:00:02Z",
            actor="bea",
            run_id=RUN["run_id"],
            commit=RUN["commit"],
        ),
        _event(type="plan.approved", seq=4, ts="2026-11-27T00:00:04Z", actor="cy"),
    ]
    rows = _rows(events)
    assert [row["seq"] for row in rows] == [1, 2, 4]
    assert [row["kind"] for row in rows] == ["plan", "evidence", "plan"]
    assert [row["ts"] for row in rows] == [event["ts"] for event in events]
    assert [row["actor"] for row in rows] == ["ada", "bea", "cy"]
    for row, event in zip(rows, events, strict=True):
        assert set(row) == _TEN
        assert row["requirement_revision"] == event["requirement_revision"]
        assert row["plan_revision"] == event["plan_revision"]
        assert row["run_id"] == event["run_id"]
        assert row["commit"] == event["commit"]
        assert row["valid"] is True
        assert row["invalid_reason"] == ""


def test_other_event_types_are_not_approvals() -> None:
    events = [
        _event(type="plan.approved", seq=1),
        _event(type="run.linked", seq=2, ts="2026-11-27T00:00:02Z"),
        _event(
            type="evidence.approved",
            seq=3,
            ts="2026-11-27T00:00:03Z",
            run_id=RUN["run_id"],
            commit=RUN["commit"],
        ),
    ]
    rows = _rows(events)
    assert [row["seq"] for row in rows] == [1, 3]
    assert [row["kind"] for row in rows] == ["plan", "evidence"]


def test_a_plan_approval_is_valid_for_the_current_revisions() -> None:
    rows = _rows([_event(type="plan.approved", seq=1)], run=None)
    assert len(rows) == 1
    assert rows[0]["valid"] is True
    assert rows[0]["invalid_reason"] == ""
    assert rows[0]["kind"] == "plan"


def test_a_plan_approval_for_another_requirement_revision_is_invalid() -> None:
    rows = _rows([_event(type="plan.approved")], requirement_revision="req-other", run=None)
    assert rows[0]["valid"] is False
    assert rows[0]["invalid_reason"] == _REASON_REQUIREMENT


def test_a_plan_approval_for_another_plan_revision_is_invalid() -> None:
    rows = _rows([_event(type="plan.approved")], plan_revision="plan-other", run=None)
    assert rows[0]["valid"] is False
    assert rows[0]["invalid_reason"] == _REASON_PLAN


def test_requirement_reason_comes_before_plan_reason() -> None:
    rows = _rows(
        [_event(type="plan.approved")],
        requirement_revision="req-other",
        plan_revision="plan-other",
        run=None,
    )
    assert rows[0]["valid"] is False
    assert rows[0]["invalid_reason"] == _REASON_REQUIREMENT


def test_an_evidence_approval_is_valid_for_the_same_run_commit_and_revisions() -> None:
    event = _event(
        type="evidence.approved",
        seq=1,
        run_id=RUN["run_id"],
        commit=RUN["commit"],
    )
    rows = _rows([event])
    assert rows[0]["kind"] == "evidence"
    assert rows[0]["valid"] is True
    assert rows[0]["invalid_reason"] == ""
    assert rows[0]["run_id"] == RUN["run_id"]
    assert rows[0]["commit"] == RUN["commit"]


def test_an_evidence_approval_is_invalid_without_its_run() -> None:
    event = _event(
        type="evidence.approved",
        run_id=RUN["run_id"],
        commit=RUN["commit"],
    )
    cases = (
        None,
        {**RUN, "run_id": "run-other"},
        {**RUN, "commit": "d" * 40},
    )
    for run in cases:
        rows = _rows([event], run=run)
        assert rows[0]["valid"] is False
        assert rows[0]["invalid_reason"] == _REASON_RUN


def test_an_evidence_approval_is_invalid_when_the_run_no_longer_passes() -> None:
    event = _event(
        type="evidence.approved",
        run_id=RUN["run_id"],
        commit=RUN["commit"],
    )
    rows = _rows([event], run={**RUN, "verdict": "fail"})
    assert rows[0]["valid"] is False
    assert rows[0]["invalid_reason"] == _REASON_VERDICT


def test_evidence_is_approved_needs_a_valid_evidence_row() -> None:
    assert evidence_is_approved([]) is False
    plan_row = _rows([_event(type="plan.approved")], run=None)
    assert plan_row[0]["valid"] is True
    assert evidence_is_approved(plan_row) is False
    invalid_evidence = _rows(
        [_event(type="evidence.approved", seq=1, run_id=RUN["run_id"], commit=RUN["commit"])],
        requirement_revision="req-other",
    )
    assert invalid_evidence[0]["valid"] is False
    assert evidence_is_approved(invalid_evidence) is False
    valid_evidence = _rows(
        [_event(type="evidence.approved", seq=2, run_id=RUN["run_id"], commit=RUN["commit"])]
    )
    assert valid_evidence[0]["valid"] is True
    assert evidence_is_approved(invalid_evidence + valid_evidence) is True


def test_a_requirement_without_a_ledger_has_empty_lists(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    assert record["approvals"] == []
    assert record["events"] == []


def test_reading_creates_no_ledger(ws: Path) -> None:
    listed = build_requirements_list(ws)
    for item in listed["requirements"]:
        build_requirement_record(ws, item["key"])
    assert not (ws / ".lenses-local" / "requirements").exists()


def test_approved_evidence_makes_the_requirement_ready_to_release(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["phase"] == "release"
    assert item["state"] == "release_ready"
    assert item["next_action"]["id"] == "release"
    assert record["phase"] == "release"
    assert record["state"] == "release_ready"
    assert record["next_action"]["id"] == "release"
    assert len(record["approvals"]) == 1
    approval = record["approvals"][0]
    assert approval["kind"] == "evidence"
    assert approval["valid"] is True
    assert approval["actor"] == "ada"
    assert approval["seq"] == 1
    current = [row["id"] for row in record["sections"] if row["current"]]
    assert current == ["release"]


def test_the_record_events_leave_out_the_idempotency_key(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert len(record["events"]) == 1
    assert record["events"][0]["type"] == "evidence.approved"
    assert "idempotency_key" not in record["events"][0]
    assert "idem-secret-0001" not in json.dumps(record)
    stored = read_events(ws, "alpha:M1E7")
    assert stored[0]["idempotency_key"] == "idem-secret-0001"


def test_the_record_agrees_with_the_list_after_an_approval(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    for field, value in item.items():
        assert record[field] == value, field


def test_a_changed_requirement_invalidates_the_approval_and_keeps_it(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    path = ledger_path(ws, "alpha:M1E7")
    before = path.read_bytes()
    _append_line(ws / _M1E7_PROPOSAL, "\nA later sentence.\n")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["phase"] == "review"
    assert item["state"] == "in_review"
    assert item["next_action"]["id"] == "evidence.approve"
    assert len(record["approvals"]) == 1
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_REQUIREMENT
    assert path.read_bytes() == before


def test_a_second_approval_is_valid_and_the_first_stays_in_the_history(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    _append_line(ws / _M1E7_PROPOSAL, "\nA later sentence.\n")
    _approve_evidence(ws, "alpha:M1E7")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["state"] == "release_ready"
    approvals = record["approvals"]
    assert [row["valid"] for row in approvals] == [False, True]
    assert [row["seq"] for row in approvals] == [1, 2]
    assert len(record["events"]) == 2


def test_a_changed_plan_invalidates_evidence(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    _append_line(ws / _M1E7_TASKS, "\nNoted after approval.\n")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["state"] == "in_review"
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_PLAN


def test_a_new_run_invalidates_evidence(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    _rewrite_result(ws, forge_run_id="run-epic-m1e7-2")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["state"] == "in_review"
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_RUN


def test_a_run_that_stops_passing_invalidates_evidence(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    _rewrite_result(ws, ok=False, verdict="fail")
    item = _item(ws, "alpha:M1E7")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert item["state"] == "in_review"
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_VERDICT


def test_a_plan_approval_is_listed_and_does_not_move_the_requirement(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    approve_plan(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        actor="ada",
    )
    fresh = build_requirement_record(ws, "alpha:M1E3")
    assert len(fresh["approvals"]) == 1
    assert fresh["approvals"][0]["kind"] == "plan"
    assert fresh["approvals"][0]["valid"] is True
    assert fresh["phase"] == "plan"
    assert fresh["state"] == "awaiting_approval"


def test_other_requirements_are_untouched_by_an_approval(ws: Path) -> None:
    _approve_evidence(ws, "alpha:M1E7")
    for item in build_requirements_list(ws)["requirements"]:
        if item["key"] == "alpha:M1E7":
            continue
        _column, phase, state, _action, _enabled = EXPECTED[item["key"]]
        assert item["phase"] == phase, item["key"]
        assert item["state"] == state, item["key"]
