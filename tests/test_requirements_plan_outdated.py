"""A changed plan returns a charged requirement to approval."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from clear_ui_ws import EXPECTED, build_workspace, use_file_check_validate
from lenses.requirements.approvals import (
    ActionRefused,
    approve_plan,
    plan_approval_is_outdated,
)
from lenses.requirements.ledger import append_event, ledger_path, read_events
from lenses.requirements.read_model import build_requirements_list
from lenses.requirements.record import build_requirement_record

_M1E4_TASKS = Path("alpha/openspec/changes/epic-m1e4/tasks.md")
_M1E4_SPEC = Path("alpha/openspec/changes/epic-m1e4/specs/capability/spec.md")
_M1E4_PROPOSAL = Path("alpha/openspec/changes/epic-m1e4/proposal.md")
_M1E5_TASKS = Path("alpha/openspec/changes/epic-m1e5/tasks.md")
_REASON_REQUIREMENT = "The requirement changed after this approval."
_REASON_PLAN = "The plan changed after this approval."


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _charge_approved(ws: Path, key: str) -> dict[str, Any]:
    record = build_requirement_record(ws, key)
    append_event(
        ws,
        key,
        type="plan.approved",
        actor="ada",
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
    )
    return record


def _item(ws: Path, key: str) -> dict[str, Any]:
    for item in build_requirements_list(ws)["requirements"]:
        if item["key"] == key:
            return item
    raise AssertionError(key)


def _append_line(path: Path, line: str) -> None:
    path.write_bytes(path.read_bytes() + line.encode("utf-8"))


def test_no_plan_approval_is_not_outdated() -> None:
    assert plan_approval_is_outdated([]) is False
    assert plan_approval_is_outdated([{"kind": "evidence", "valid": False}]) is False


def test_a_valid_plan_approval_is_not_outdated() -> None:
    assert plan_approval_is_outdated([{"kind": "plan", "valid": True}]) is False


def test_an_invalid_plan_approval_is_outdated() -> None:
    assert plan_approval_is_outdated([{"kind": "plan", "valid": False}]) is True


def test_only_the_newest_plan_approval_counts() -> None:
    invalid_then_valid = [
        {"kind": "plan", "valid": False},
        {"kind": "plan", "valid": True},
    ]
    valid_then_invalid = [
        {"kind": "plan", "valid": True},
        {"kind": "plan", "valid": False},
    ]
    assert plan_approval_is_outdated(invalid_then_valid) is False
    assert plan_approval_is_outdated(valid_then_invalid) is True


def test_evidence_rows_are_ignored() -> None:
    valid_plan_then_invalid_evidence = [
        {"kind": "plan", "valid": True},
        {"kind": "evidence", "valid": False},
    ]
    invalid_plan_then_valid_evidence = [
        {"kind": "plan", "valid": False},
        {"kind": "evidence", "valid": True},
    ]
    assert plan_approval_is_outdated(valid_plan_then_invalid_evidence) is False
    assert plan_approval_is_outdated(invalid_plan_then_valid_evidence) is True


def test_a_charge_without_a_ledger_stays_ready(ws: Path) -> None:
    item = _item(ws, "alpha:M1E4")
    assert item["phase"] == "build"
    assert item["state"] == "ready"
    assert item["next_action"]["id"] == "assign"
    assert not (ws / ".lenses-local" / "requirements").exists()


def test_a_charge_with_a_current_approval_is_ready(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    assert item["phase"] == "build"
    assert item["state"] == "ready"
    assert item["next_action"]["id"] == "assign"
    assert len(record["approvals"]) == 1
    approval = record["approvals"][0]
    assert approval["kind"] == "plan"
    assert approval["valid"] is True


def test_a_changed_plan_returns_the_requirement_to_approval(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    path = ledger_path(ws, "alpha:M1E4")
    before = path.read_bytes()
    _append_line(ws / _M1E4_TASKS, "\nOne more step.\n")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    assert item["phase"] == "plan"
    assert item["state"] == "awaiting_approval"
    assert item["next_action"]["id"] == "plan.approve"
    assert record["phase"] == "plan"
    assert record["state"] == "awaiting_approval"
    assert record["next_action"]["id"] == "plan.approve"
    current = [row["id"] for row in record["sections"] if row["current"]]
    assert current == ["plan"]
    assert len(record["approvals"]) == 1
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_PLAN
    assert path.read_bytes() == before


def test_a_changed_spec_returns_the_requirement_to_approval(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    path = ledger_path(ws, "alpha:M1E4")
    before = path.read_bytes()
    _append_line(ws / _M1E4_SPEC, "\nOne more step.\n")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    assert item["phase"] == "plan"
    assert item["state"] == "awaiting_approval"
    assert item["next_action"]["id"] == "plan.approve"
    assert record["phase"] == "plan"
    assert record["state"] == "awaiting_approval"
    assert record["next_action"]["id"] == "plan.approve"
    current = [row["id"] for row in record["sections"] if row["current"]]
    assert current == ["plan"]
    assert len(record["approvals"]) == 1
    assert record["approvals"][0]["valid"] is False
    assert record["approvals"][0]["invalid_reason"] == _REASON_PLAN
    assert path.read_bytes() == before


def test_a_changed_requirement_returns_it_to_approval(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    _append_line(ws / _M1E4_PROPOSAL, "\nOne more step.\n")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    assert item["state"] == "awaiting_approval"
    assert record["state"] == "awaiting_approval"
    assert record["approvals"][0]["invalid_reason"] == _REASON_REQUIREMENT


def test_ticking_a_task_keeps_the_requirement_ready(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    path = ws / _M1E4_TASKS
    text = path.read_text(encoding="utf-8")
    path.write_text(text.replace("- [ ] 1.1", "- [x] 1.1", 1), encoding="utf-8")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    assert item["phase"] == "build"
    assert item["state"] == "ready"
    assert record["phase"] == "build"
    assert record["state"] == "ready"
    assert record["approvals"][0]["valid"] is True


def test_approving_again_makes_it_ready_and_keeps_the_history(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    _append_line(ws / _M1E4_TASKS, "\nOne more step.\n")
    record = build_requirement_record(ws, "alpha:M1E4")
    approve_plan(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        actor="grace",
    )
    item = _item(ws, "alpha:M1E4")
    fresh = build_requirement_record(ws, "alpha:M1E4")
    assert item["phase"] == "build"
    assert item["state"] == "ready"
    assert item["next_action"]["id"] == "assign"
    approvals = fresh["approvals"]
    assert [row["valid"] for row in approvals] == [False, True]
    assert [row["seq"] for row in approvals] == [1, 2]
    assert [row["actor"] for row in approvals] == ["ada", "grace"]


def test_a_stale_page_cannot_approve_the_changed_plan(ws: Path) -> None:
    record = _charge_approved(ws, "alpha:M1E4")
    old_plan = record["plan_revision"]
    _append_line(ws / _M1E4_TASKS, "\nOne more step.\n")
    fresh = build_requirement_record(ws, "alpha:M1E4")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            fresh,
            requirement_revision=fresh["requirement_revision"],
            plan_revision=old_plan,
            actor="grace",
        )
    assert caught.value.status == 409
    assert caught.value.error == "stale_revision"
    assert len(read_events(ws, "alpha:M1E4")) == 1


def test_a_run_under_way_is_not_interrupted(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E5")
    _append_line(ws / _M1E5_TASKS, "\nOne more step.\n")
    item = _item(ws, "alpha:M1E5")
    assert item["phase"] == "build"
    assert item["state"] == "running"


def test_the_record_agrees_with_the_list(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    _append_line(ws / _M1E4_TASKS, "\nOne more step.\n")
    item = _item(ws, "alpha:M1E4")
    record = build_requirement_record(ws, "alpha:M1E4")
    for field, value in item.items():
        assert record[field] == value, field


def test_other_requirements_are_untouched(ws: Path) -> None:
    _charge_approved(ws, "alpha:M1E4")
    _append_line(ws / _M1E4_TASKS, "\nOne more step.\n")
    for item in build_requirements_list(ws)["requirements"]:
        if item["key"] == "alpha:M1E4":
            continue
        _column, phase, state, _action, _enabled = EXPECTED[item["key"]]
        assert item["phase"] == phase, item["key"]
        assert item["state"] == state, item["key"]
