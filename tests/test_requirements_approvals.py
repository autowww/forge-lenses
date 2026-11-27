"""Plan approval: one ledger event bound to the revisions the approver saw."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.approvals import ActionRefused, approve_evidence, approve_plan
from lenses.requirements.ledger import ledger_path, read_events
from lenses.requirements.record import build_requirement_record

_MISSING = (
    "This action needs the requirement revision and the plan revision it was decided on."
)
_STALE = "The requirement or its plan changed since this page was loaded."
_NOT_WAITING = "This requirement is not waiting for plan approval."
_READ_ONLY = "You have read-only access to this repository."
_MISSING_EVIDENCE = "This action needs the run and the commit the evidence belongs to."
_NOT_WAITING_EVIDENCE = "This requirement is not waiting for evidence approval."
_RUN_NOT_PASSED = "Evidence can be approved only for a run that passed."
_NO_COMMIT = "The run did not report a commit, so its evidence cannot be bound."
_STALE_EVIDENCE = "A different run or commit is current for this requirement."
_SPEC = Path("alpha/openspec/changes/epic-m1e3/specs/capability/spec.md")
_M1E7_RUN = Path(".lenses-local") / "epic-runs" / "epic-m1e7"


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


def test_evidence_approval_is_one_event_bound_to_run_and_commit(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    run = record["run"]
    event = approve_evidence(
        ws,
        record,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        run_id=run["run_id"],
        commit=run["commit"],
        actor="ada",
        idempotency_key="idem-ev-1",
        correlation_id="corr-2",
    )
    stored = read_events(ws, "alpha:M1E7")
    assert event == stored[0]
    assert len(stored) == 1
    assert event["type"] == "evidence.approved"
    assert event["key"] == "alpha:M1E7"
    assert event["key"] == record["key"]
    assert event["seq"] == 1
    assert event["requirement_revision"] == record["requirement_revision"]
    assert event["plan_revision"] == record["plan_revision"]
    assert event["run_id"] == run["run_id"]
    assert event["commit"] == run["commit"]
    assert event["actor"] == "ada"
    assert event["idempotency_key"] == "idem-ev-1"
    assert event["correlation_id"] == "corr-2"


def test_evidence_missing_revision_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    run = record["run"]
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision="",
            plan_revision=record["plan_revision"],
            run_id=run["run_id"],
            commit=run["commit"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 400
    assert refused.error == "missing_revision"
    assert refused.detail == _MISSING
    assert not _requirements_dir(ws).exists()


def test_missing_run_or_commit_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    run = record["run"]
    pairs = (
        (None, run["commit"]),
        ("", run["commit"]),
        (run["run_id"], ""),
        (run["run_id"], None),
        (run["run_id"], 7),
    )
    for run_id, commit in pairs:
        with pytest.raises(ActionRefused) as caught:
            approve_evidence(
                ws,
                record,
                requirement_revision=record["requirement_revision"],
                plan_revision=record["plan_revision"],
                run_id=run_id,
                commit=commit,
                actor="ada",
            )
        refused = caught.value
        assert refused.status == 400
        assert refused.error == "missing_evidence"
        assert refused.detail == _MISSING_EVIDENCE
        assert not _requirements_dir(ws).exists()


def test_an_incomplete_request_is_told_so_before_it_is_told_it_is_stale(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision="0" * 16,
            plan_revision=record["plan_revision"],
            run_id="",
            commit=record["run"]["commit"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 400
    assert refused.error == "missing_evidence"
    assert refused.detail == _MISSING_EVIDENCE
    assert not _requirements_dir(ws).exists()


def test_evidence_stale_revision_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    run = record["run"]
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision="0" * 16,
            run_id=run["run_id"],
            commit=run["commit"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "stale_revision"
    assert refused.detail == _STALE
    assert refused.extra["current"] == {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
    }
    assert not _requirements_dir(ws).exists()


def test_evidence_in_another_state_is_refused(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision=record["plan_revision"],
            run_id="run-other",
            commit="a" * 40,
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "action_not_available"
    assert refused.detail == _NOT_WAITING_EVIDENCE
    assert refused.extra["next_action"]["id"] == "plan.approve"
    assert not _requirements_dir(ws).exists()


def test_stale_documentation_refuses_evidence_approval(ws: Path) -> None:
    record = build_requirement_record(ws, "beta:M1E3")
    run = record["run"]
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision=record["plan_revision"],
            run_id=run["run_id"],
            commit=run["commit"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "action_not_available"
    assert refused.extra["next_action"]["id"] == "docs.refresh"
    assert not _requirements_dir(ws).exists()


def test_a_run_that_did_not_pass_is_refused(ws: Path) -> None:
    original = build_requirement_record(ws, "alpha:M1E7")
    run_id = original["run"]["run_id"]
    commit = original["run"]["commit"]
    run_dir = ws / _M1E7_RUN
    result_path = run_dir / "workcell-result.json"

    def refuse(expected_verdict: str | None) -> None:
        record = build_requirement_record(ws, "alpha:M1E7")
        if expected_verdict is None:
            assert record["run"] is None
        else:
            assert record["run"]["verdict"] == expected_verdict
        with pytest.raises(ActionRefused) as caught:
            approve_evidence(
                ws,
                record,
                requirement_revision=record["requirement_revision"],
                plan_revision=record["plan_revision"],
                run_id=run_id,
                commit=commit,
                actor="ada",
            )
        refused = caught.value
        assert refused.status == 409
        assert refused.error == "run_not_passed"
        assert refused.detail == _RUN_NOT_PASSED
        assert not _requirements_dir(ws).exists()

    result_path.unlink()
    refuse("pending")

    result_path.write_text(
        json.dumps({"ok": False, "verdict": "fail"}) + "\n",
        encoding="utf-8",
    )
    refuse("fail")

    shutil.rmtree(run_dir)
    refuse(None)


def test_a_run_without_a_commit_is_refused(ws: Path) -> None:
    original = build_requirement_record(ws, "alpha:M1E7")
    result_path = ws / _M1E7_RUN / "workcell-result.json"
    stored = json.loads(result_path.read_text(encoding="utf-8"))
    del stored["commit"]
    result_path.write_text(json.dumps(stored) + "\n", encoding="utf-8")
    record = build_requirement_record(ws, "alpha:M1E7")
    assert record["run"]["verdict"] == "pass"
    assert record["run"]["commit"] == ""
    with pytest.raises(ActionRefused) as caught:
        approve_evidence(
            ws,
            record,
            requirement_revision=record["requirement_revision"],
            plan_revision=record["plan_revision"],
            run_id=original["run"]["run_id"],
            commit=original["run"]["commit"],
            actor="ada",
        )
    refused = caught.value
    assert refused.status == 409
    assert refused.error == "run_has_no_commit"
    assert refused.detail == _NO_COMMIT
    assert not _requirements_dir(ws).exists()


def test_another_run_or_commit_is_refused_with_the_current_ones(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E7")
    run = record["run"]
    current = {"run_id": run["run_id"], "commit": run["commit"]}
    cases = (
        ("run-other", run["commit"]),
        (run["run_id"], "f" * 40),
    )
    for run_id, commit in cases:
        with pytest.raises(ActionRefused) as caught:
            approve_evidence(
                ws,
                record,
                requirement_revision=record["requirement_revision"],
                plan_revision=record["plan_revision"],
                run_id=run_id,
                commit=commit,
                actor="ada",
            )
        refused = caught.value
        assert refused.status == 409
        assert refused.error == "stale_evidence"
        assert refused.detail == _STALE_EVIDENCE
        assert refused.extra["current"] == current
        assert not _requirements_dir(ws).exists()


def test_plan_and_evidence_approvals_share_one_ledger_per_requirement(ws: Path) -> None:
    plan_record = build_requirement_record(ws, "alpha:M1E3")
    approve_plan(
        ws,
        plan_record,
        requirement_revision=plan_record["requirement_revision"],
        plan_revision=plan_record["plan_revision"],
        actor="ada",
    )
    evidence_record = build_requirement_record(ws, "alpha:M1E7")
    run = evidence_record["run"]
    approve_evidence(
        ws,
        evidence_record,
        requirement_revision=evidence_record["requirement_revision"],
        plan_revision=evidence_record["plan_revision"],
        run_id=run["run_id"],
        commit=run["commit"],
        actor="ada",
    )
    plan_events = read_events(ws, "alpha:M1E3")
    evidence_events = read_events(ws, "alpha:M1E7")
    assert len(plan_events) == 1
    assert plan_events[0]["seq"] == 1
    assert plan_events[0]["type"] == "plan.approved"
    assert len(evidence_events) == 1
    assert evidence_events[0]["seq"] == 1
    assert evidence_events[0]["type"] == "evidence.approved"
