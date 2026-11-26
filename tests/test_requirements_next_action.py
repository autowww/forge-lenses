"""Resolve exactly one next action for a requirement state."""

from __future__ import annotations

import pytest

from lenses.requirements.phase import (
    MUTATING_ACTIONS,
    STATE_LABELS,
    NextAction,
    resolve_next_action,
)

READ_ONLY_REASON = "You have read-only access to this repository."
HOLD_REASON = "This change is on a cross-repository hold."
DIRTY_REASON = "The repository has uncommitted changes."
DEPLOY_REASON = "Release orchestration is turned off for this workspace."

ACTION_TABLE = (
    ("draft", "plan.request", "Create a plan", "overview"),
    ("planning", "plan.wait", "Waiting for the plan", "plan"),
    ("awaiting_approval", "plan.approve", "Approve plan", "plan"),
    ("ready", "assign", "Assign agent", "agent"),
    ("running", "run.follow", "Follow the run", "agent"),
    ("blocked", "fix", "Request a fix", "agent"),
    ("docs_stale", "docs.refresh", "Refresh documentation", "evidence"),
    ("in_review", "evidence.approve", "Approve evidence", "evidence"),
    ("release_ready", "release", "Prepare release", "release"),
    ("shipped", "none", "Shipped", "release"),
    ("closed", "none", "Closed", "release"),
)


def test_every_state_resolves() -> None:
    for state in STATE_LABELS:
        action = resolve_next_action(state)
        assert isinstance(action, NextAction)
        assert action.id
        assert action.label
        assert action.section


@pytest.mark.parametrize(
    ("state", "action_id", "label", "section"),
    ACTION_TABLE,
)
def test_action_table(state: str, action_id: str, label: str, section: str) -> None:
    action = resolve_next_action(state)
    assert action.id == action_id
    assert action.label == label
    assert action.section == section


def test_enabled_by_default_for_mutating_actions() -> None:
    for state, action_id, _label, _section in ACTION_TABLE:
        if action_id not in MUTATING_ACTIONS:
            continue
        action = resolve_next_action(state)
        assert action.enabled is True
        assert action.blocked_reason == ""


def test_informational_actions_never_enabled() -> None:
    for state in ("planning", "running", "shipped", "closed"):
        action = resolve_next_action(
            state,
            read_only=True,
            repo_dirty=True,
            overlays=["l4_hold"],
        )
        assert action.enabled is False
        assert action.blocked_reason == ""


def test_read_only_disables_with_reason() -> None:
    for state, action_id, _label, _section in ACTION_TABLE:
        if action_id not in MUTATING_ACTIONS:
            continue
        action = resolve_next_action(state, read_only=True)
        assert action.enabled is False
        assert action.blocked_reason == READ_ONLY_REASON


def test_l4_hold_disables_with_reason() -> None:
    action = resolve_next_action("awaiting_approval", overlays=["l4_hold"])
    assert action.enabled is False
    assert action.blocked_reason == HOLD_REASON


def test_dirty_repo_blocks_assign_and_fix_only() -> None:
    ready = resolve_next_action("ready", repo_dirty=True)
    assert ready.enabled is False
    assert ready.blocked_reason == DIRTY_REASON

    blocked = resolve_next_action("blocked", repo_dirty=True)
    assert blocked.enabled is False
    assert blocked.blocked_reason == DIRTY_REASON

    approval = resolve_next_action("awaiting_approval", repo_dirty=True)
    assert approval.enabled is True
    assert approval.blocked_reason == ""

    review = resolve_next_action("in_review", repo_dirty=True)
    assert review.enabled is True
    assert review.blocked_reason == ""


def test_release_needs_deploy_orchestration() -> None:
    release = resolve_next_action("release_ready", deploy_enabled=False)
    assert release.enabled is False
    assert release.blocked_reason == DEPLOY_REASON

    review = resolve_next_action("in_review", deploy_enabled=False)
    assert review.enabled is True
    assert review.blocked_reason == ""


def test_rule_precedence() -> None:
    read_only = resolve_next_action(
        "ready",
        read_only=True,
        repo_dirty=True,
        overlays=["l4_hold"],
    )
    assert read_only.enabled is False
    assert read_only.blocked_reason == READ_ONLY_REASON

    on_hold = resolve_next_action(
        "ready",
        read_only=False,
        repo_dirty=True,
        overlays=["l4_hold"],
    )
    assert on_hold.enabled is False
    assert on_hold.blocked_reason == HOLD_REASON


def test_as_dict_keys() -> None:
    payload = resolve_next_action("draft").as_dict()
    assert set(payload) == {"id", "label", "enabled", "blocked_reason", "section"}


def test_unknown_state_raises() -> None:
    with pytest.raises(ValueError):
        resolve_next_action("done")
