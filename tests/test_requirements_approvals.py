"""Plan approval: one ledger event bound to the revisions the approver saw."""

from __future__ import annotations

from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.approvals import ActionRefused, approve_plan
from lenses.requirements.ledger import ledger_path, read_events
from lenses.requirements.record import build_requirement_record

_MISSING = (
    "This action needs the requirement revision and the plan revision it was decided on."
)
_STALE = "The requirement or its plan changed since this page was loaded."
_NOT_WAITING = "This requirement is not waiting for plan approval."
_READ_ONLY = "You have read-only access to this repository."
_SPEC = Path("alpha/openspec/changes/epic-m1e3/specs/capability/spec.md")


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _requirements_dir(ws: Path) -> Path:
    return ws / ".lenses-local" / "requirements"


def test_plan_approval_is_one_event_bound_to_both_revisions(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    event = approve_plan(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        actor="ada",
        idempotency_key="idem-plan-1",
        correlation_id="corr-1",
    )
    stored = read_events(ws, "alpha:M1E3")
    assert event == stored[0]
    assert len(stored) == 1
    assert event["type"] == "plan.approved"
    assert event["key"] == "alpha:M1E3"
    assert event["key"] == record["key"]
    assert event["seq"] == 1
    assert event["requirement_revision"] == record["requirement_revision"]
    assert event["plan_revision"] == record["plan_revision"]
    assert event["actor"] == "ada"
    assert event["idempotency_key"] == "idem-plan-1"
    assert event["correlation_id"] == "corr-1"
    assert event["run_id"] == ""
    assert event["commit"] == ""


def test_missing_revision_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    req = record["requirement_revision"]
    plan = record["plan_revision"]
    pairs = ((None, plan), ("", plan), (req, ""), (req, None), (req, 7))
    for requirement_revision, plan_revision in pairs:
        with pytest.raises(ActionRefused) as caught:
            approve_plan(
                ws,
                record,
                requirement_revision=requirement_revision,
                plan_revision=plan_revision,
                actor="ada",
            )
        refused = caught.value
        assert refused.status == 400
        assert refused.error == "missing_revision"
        assert refused.detail == _MISSING
        assert not _requirements_dir(ws).exists()


def test_stale_requirement_revision_is_refused_with_the_current_ones(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision="0" * 16,
            plan_revision=record["plan_revision"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "stale_revision"
    assert refused.extra["current"] == {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
    }
    assert not _requirements_dir(ws).exists()


def test_stale_plan_revision_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision="0" * 16,
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "stale_revision"
    assert refused.extra["current"] == {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
    }
    assert not _requirements_dir(ws).exists()


def test_an_edited_spec_makes_the_old_revision_stale(ws: Path) -> None:
    first = build_requirement_record(ws, "alpha:M1E3")
    spec = ws / _SPEC
    with spec.open("a", encoding="utf-8") as handle:
        handle.write("\nEdited after the page was loaded.\n")
    fresh = build_requirement_record(ws, "alpha:M1E3")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            fresh,
            requirement_revision=first["requirement_revision"],
            plan_revision=first["plan_revision"],
            actor="ada",
        )
    assert caught.value.error == "stale_revision"
    assert not _requirements_dir(ws).exists()
    event = approve_plan(
        ws,
        fresh,
        requirement_revision=fresh["requirement_revision"],
        plan_revision=fresh["plan_revision"],
        actor="ada",
    )
    assert event["type"] == "plan.approved"
    assert event["requirement_revision"] == fresh["requirement_revision"]
    assert event["plan_revision"] == fresh["plan_revision"]
    assert event == read_events(ws, "alpha:M1E3")[0]


def test_another_state_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E4")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision=record["plan_revision"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "action_not_available"
    assert refused.detail == _NOT_WAITING
    assert refused.extra["next_action"]["id"] == "assign"
    assert not _requirements_dir(ws).exists()


def test_a_disabled_action_is_refused_with_its_reason(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3", read_only=True)
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision=record["plan_revision"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "action_not_available"
    assert refused.detail == _READ_ONLY
    assert not _requirements_dir(ws).exists()


def test_stale_revision_is_reported_before_the_state(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E4")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision="0" * 16,
            plan_revision=record["plan_revision"],
            actor="ada",
        )
    assert caught.value.error == "stale_revision"


def test_refusal_body(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    with pytest.raises(ActionRefused) as caught:
        approve_plan(
            ws,
            record,
            requirement_revision="0" * 16,
            plan_revision=record["plan_revision"],
            actor="ada",
        )
    assert caught.value.as_body() == {
        "ok": False,
        "error": "stale_revision",
        "detail": _STALE,
        "current": {
            "requirement_revision": record["requirement_revision"],
            "plan_revision": record["plan_revision"],
        },
    }


def test_two_approvals_are_two_events(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    first = approve_plan(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        actor="ada",
    )
    path = ledger_path(ws, "alpha:M1E3")
    first_line = path.read_bytes().splitlines()[0]
    second = approve_plan(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        actor="ada",
    )
    assert first["seq"] == 1
    assert second["seq"] == 2
    assert path.read_bytes().splitlines()[0] == first_line
