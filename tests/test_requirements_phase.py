"""Spec Flow column plus conditions maps to one phase and one state."""

from __future__ import annotations

import pytest

from lenses.epic_spec_board import SPEC_FLOW_COLUMNS
from lenses.requirements.phase import (
    PHASES,
    SECTIONS,
    STATE_LABELS,
    PhaseState,
    map_column,
    section_for_phase,
)


def test_every_spec_flow_column_maps() -> None:
    phase_ids = {phase_id for phase_id, _label in PHASES}
    for column in SPEC_FLOW_COLUMNS:
        mapped = map_column(column)
        assert isinstance(mapped, PhaseState)
        assert mapped.phase in phase_ids
        assert mapped.state in STATE_LABELS
        assert mapped.label == STATE_LABELS[mapped.state]


def test_simple_columns() -> None:
    assert map_column("intent") == PhaseState("define", "draft", "Draft")
    assert map_column("specify") == PhaseState("plan", "planning", "Planning")
    assert map_column("ready") == PhaseState("plan", "awaiting_approval", "Awaiting approval")
    assert map_column("charged") == PhaseState("build", "ready", "Ready to build")


def test_apply_running_and_blocked() -> None:
    running = map_column("apply")
    assert running.phase == "build"
    assert running.state == "running"
    assert running.label == "Running"

    blocked_overlay = map_column("apply", overlays=["blocked"])
    assert blocked_overlay.phase == "build"
    assert blocked_overlay.state == "blocked"
    assert blocked_overlay.label == "Blocked"

    blocked_gate = map_column("apply", gate_failed=True)
    assert blocked_gate.phase == "build"
    assert blocked_gate.state == "blocked"
    assert blocked_gate.label == "Blocked"


def test_verify_states() -> None:
    default = map_column("verify")
    assert default.phase == "review"
    assert default.state == "in_review"
    assert default.label == "In review"

    stale = map_column("verify", overlays=["wiki_stale"])
    assert stale.phase == "review"
    assert stale.state == "docs_stale"
    assert stale.label == "Documentation is stale"

    approved = map_column("verify", evidence_approved=True)
    assert approved.phase == "release"
    assert approved.state == "release_ready"
    assert approved.label == "Ready to release"

    approved_and_stale = map_column(
        "verify",
        overlays=["wiki_stale"],
        evidence_approved=True,
    )
    assert approved_and_stale.phase == "release"
    assert approved_and_stale.state == "release_ready"
    assert approved_and_stale.label == "Ready to release"


def test_archived_shipped_only_with_completed_rollout() -> None:
    closed = map_column("archived")
    assert closed.phase == "release"
    assert closed.state == "closed"
    assert closed.label == "Closed"

    shipped = map_column("archived", rollout_complete=True)
    assert shipped.phase == "release"
    assert shipped.state == "shipped"
    assert shipped.label == "Shipped"


def test_flags_do_not_leak_across_columns() -> None:
    mapped = map_column(
        "intent",
        overlays=["blocked", "wiki_stale"],
        gate_failed=True,
        evidence_approved=True,
        rollout_complete=True,
    )
    assert mapped.phase == "define"
    assert mapped.state == "draft"
    assert mapped.label == "Draft"


def test_unknown_column_raises() -> None:
    with pytest.raises(ValueError):
        map_column("done")
    with pytest.raises(ValueError):
        map_column("")


def test_labels_and_case() -> None:
    assert map_column(" Ready ").label == "Awaiting approval"
    assert map_column("READY").state == "awaiting_approval"
    assert map_column("InTeNt").phase == "define"
    assert STATE_LABELS == {
        "draft": "Draft",
        "planning": "Planning",
        "awaiting_approval": "Awaiting approval",
        "ready": "Ready to build",
        "running": "Running",
        "blocked": "Blocked",
        "in_review": "In review",
        "docs_stale": "Documentation is stale",
        "release_ready": "Ready to release",
        "shipped": "Shipped",
        "closed": "Closed",
    }


def test_section_for_phase() -> None:
    assert PHASES == (
        ("define", "Define"),
        ("plan", "Plan"),
        ("build", "Build"),
        ("review", "Review"),
        ("release", "Release"),
    )
    assert SECTIONS == (
        ("overview", "define", "Define"),
        ("plan", "plan", "Plan"),
        ("agent", "build", "Build"),
        ("evidence", "review", "Review"),
        ("release", "release", "Release"),
    )
    assert section_for_phase("define") == "overview"
    assert section_for_phase("plan") == "plan"
    assert section_for_phase("build") == "agent"
    assert section_for_phase("review") == "evidence"
    assert section_for_phase("release") == "release"
    with pytest.raises(ValueError):
        section_for_phase("ship")


def test_charged_with_an_outdated_plan_approval_awaits_approval() -> None:
    outdated = map_column("charged", plan_approval_outdated=True)
    assert outdated.phase == "plan"
    assert outdated.state == "awaiting_approval"
    assert outdated.label == "Awaiting approval"
    current = map_column("charged", plan_approval_outdated=False)
    assert current.phase == "build"
    assert current.state == "ready"


def test_plan_approval_flag_is_for_the_charged_column_only() -> None:
    for column in ("intent", "specify", "ready", "apply", "verify", "archived"):
        assert map_column(column, plan_approval_outdated=True) == map_column(column)
