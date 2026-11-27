"""Process node state from the ledger. The latest progress event decides the picture."""

from __future__ import annotations

from lenses.requirements.process import NODE_IDS, node_states

_CREATED = {"type": "requirement.created"}
_PLAN = {"type": "plan.requested"}
_APPROVED = {"type": "plan.approved"}
_ASSIGNED = {"type": "run.assigned"}
_LINKED = {"type": "run.linked"}
_FIX = {"type": "fix.requested"}
_EVIDENCE = {"type": "evidence.approved"}
_RELEASE = {"type": "release.requested"}

_THROUGH_APPROVED = [_CREATED, _PLAN, _APPROVED]
_THROUGH_ASSIGNED = [*_THROUGH_APPROVED, _ASSIGNED]


def _by_id(events: list[dict]) -> dict[str, dict]:
    return {row["id"]: row for row in node_states(events)}


def test_nine_nodes_are_named_in_order() -> None:
    assert NODE_IDS == (
        "define",
        "plan",
        "approve",
        "assign",
        "execute",
        "verify",
        "evidence",
        "release",
        "deploy",
    )
    rows = node_states([])
    assert [row["id"] for row in rows] == list(NODE_IDS)
    assert all(row["state"] == "idle" for row in rows)
    assert all(row["retries"] == 0 for row in rows)


def test_creating_a_requirement_is_on_define() -> None:
    states = {row["id"]: row["state"] for row in node_states([_CREATED])}
    assert states["define"] == "current"
    assert all(state == "idle" for node_id, state in states.items() if node_id != "define")


def test_an_approved_plan_waits_to_be_assigned() -> None:
    states = {row["id"]: row["state"] for row in node_states(_THROUGH_APPROVED)}
    assert states["define"] == "done"
    assert states["plan"] == "done"
    assert states["approve"] == "done"
    assert states["assign"] == "current"
    assert states["execute"] == "idle"
    assert states["verify"] == "idle"
    assert states["evidence"] == "idle"
    assert states["release"] == "idle"
    assert states["deploy"] == "idle"


def test_an_assignment_is_on_execute() -> None:
    states = {row["id"]: row["state"] for row in node_states(_THROUGH_ASSIGNED)}
    assert states["assign"] == "done"
    assert states["execute"] == "current"


def test_a_linked_run_is_on_execute() -> None:
    states = {row["id"]: row["state"] for row in node_states([*_THROUGH_APPROVED, _LINKED])}
    assert states["assign"] == "done"
    assert states["execute"] == "current"


def test_a_fix_fails_verify_and_retries_assign() -> None:
    rows = _by_id([*_THROUGH_ASSIGNED, _FIX])
    assert rows["assign"]["state"] == "retried"
    assert rows["assign"]["retries"] == 1
    assert rows["execute"]["state"] == "current"
    assert rows["verify"]["state"] == "failed"
    assert rows["evidence"]["state"] == "idle"
    assert rows["release"]["state"] == "idle"
    assert rows["deploy"]["state"] == "idle"


def test_two_fixes_count_two_retries() -> None:
    rows = _by_id([*_THROUGH_ASSIGNED, _FIX, _FIX])
    assert rows["assign"]["retries"] == 2
    assert rows["assign"]["state"] == "retried"
    assert rows["verify"]["state"] == "failed"


def test_accepted_evidence_clears_the_failure() -> None:
    rows = _by_id([*_THROUGH_ASSIGNED, _FIX, _EVIDENCE])
    assert rows["assign"]["state"] == "done"
    assert rows["assign"]["retries"] == 1
    assert rows["verify"]["state"] == "done"
    assert rows["evidence"]["state"] == "done"
    assert rows["release"]["state"] == "current"
    assert rows["deploy"]["state"] == "idle"


def test_a_release_request_is_on_deploy() -> None:
    rows = node_states([*_THROUGH_ASSIGNED, _FIX, _EVIDENCE, _RELEASE])
    by_id = {row["id"]: row for row in rows}
    assert by_id["release"]["state"] == "done"
    assert by_id["deploy"]["state"] == "current"
    assert all(row["state"] != "complete" for row in rows)


def test_element_and_docs_events_do_not_move_the_node() -> None:
    approved = node_states(_THROUGH_APPROVED)
    with_noise = node_states(
        [
            *_THROUGH_APPROVED,
            {"type": "element.prepared"},
            {"type": "docs.refresh_requested"},
        ]
    )
    assert with_noise == approved
