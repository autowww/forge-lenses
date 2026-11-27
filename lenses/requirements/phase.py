"""Map a Spec Flow column and its conditions to one phase and one state.

Rows are checked top to bottom. An unknown column or phase is a ValueError.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

PHASES: tuple[tuple[str, str], ...] = (
    ("define", "Define"),
    ("plan", "Plan"),
    ("build", "Build"),
    ("review", "Review"),
    ("release", "Release"),
)

SECTIONS: tuple[tuple[str, str, str], ...] = (
    ("overview", "define", "Define"),
    ("plan", "plan", "Plan"),
    ("agent", "build", "Build"),
    ("evidence", "review", "Review"),
    ("release", "release", "Release"),
)

STATE_LABELS: dict[str, str] = {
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

_SIMPLE_COLUMNS: dict[str, tuple[str, str]] = {
    "intent": ("define", "draft"),
    "specify": ("plan", "planning"),
    "ready": ("plan", "awaiting_approval"),
    "charged": ("build", "ready"),
}


@dataclass(frozen=True)
class PhaseState:
    phase: str
    state: str
    label: str


def map_column(
    column: str,
    *,
    overlays: Iterable[str] = (),
    gate_failed: bool = False,
    evidence_approved: bool = False,
    rollout_complete: bool = False,
    plan_approval_outdated: bool = False,
) -> PhaseState:
    """Return the phase and state for one Spec Flow column."""
    key = column.strip().lower()
    overlay_names = {name.strip() for name in overlays}
    if key == "charged" and plan_approval_outdated:
        return _phase_state("plan", "awaiting_approval")
    simple = _SIMPLE_COLUMNS.get(key)
    if simple is not None:
        return _phase_state(*simple)
    if key == "apply":
        if "blocked" in overlay_names or gate_failed:
            return _phase_state("build", "blocked")
        return _phase_state("build", "running")
    if key == "verify":
        if evidence_approved:
            return _phase_state("release", "release_ready")
        if "wiki_stale" in overlay_names:
            return _phase_state("review", "docs_stale")
        return _phase_state("review", "in_review")
    if key == "archived":
        if rollout_complete:
            return _phase_state("release", "shipped")
        return _phase_state("release", "closed")
    raise ValueError(f"unknown Spec Flow column: {column!r}")


def section_for_phase(phase: str) -> str:
    """Return the record section id for a phase."""
    for section_id, phase_id, _label in SECTIONS:
        if phase_id == phase:
            return section_id
    raise ValueError(f"unknown phase: {phase!r}")


def _phase_state(phase: str, state: str) -> PhaseState:
    return PhaseState(phase=phase, state=state, label=STATE_LABELS[state])


@dataclass(frozen=True)
class NextAction:
    """The single next action for one requirement state."""

    id: str
    label: str
    enabled: bool
    blocked_reason: str
    section: str

    def as_dict(self) -> dict[str, object]:
        return {
            "id": self.id,
            "label": self.label,
            "enabled": self.enabled,
            "blocked_reason": self.blocked_reason,
            "section": self.section,
        }


MUTATING_ACTIONS: frozenset[str] = frozenset(
    {
        "plan.request",
        "plan.approve",
        "assign",
        "fix",
        "docs.refresh",
        "evidence.approve",
        "release",
    }
)

# state -> (id, label, section). Looked up as data, not as an if-chain.
_NEXT_ACTIONS: dict[str, tuple[str, str, str]] = {
    "draft": ("plan.request", "Create a plan", "overview"),
    "planning": ("plan.wait", "Waiting for the plan", "plan"),
    "awaiting_approval": ("plan.approve", "Approve plan", "plan"),
    "ready": ("assign", "Assign agent", "agent"),
    "running": ("run.follow", "Follow the run", "agent"),
    "blocked": ("fix", "Request a fix", "agent"),
    "docs_stale": ("docs.refresh", "Refresh documentation", "evidence"),
    "in_review": ("evidence.approve", "Approve evidence", "evidence"),
    "release_ready": ("release", "Prepare release", "release"),
    "shipped": ("none", "Shipped", "release"),
    "closed": ("none", "Closed", "release"),
}

_INFORMATIONAL_ACTIONS = frozenset({"plan.wait", "run.follow", "none"})
_DIRTY_BLOCKED_ACTIONS = frozenset({"assign", "fix"})

_READ_ONLY_REASON = "You have read-only access to this repository."
_HOLD_REASON = "This change is on a cross-repository hold."
_DIRTY_REASON = "The repository has uncommitted changes."
_DEPLOY_OFF_REASON = "Release orchestration is turned off for this workspace."


_RUN_NOT_PASSED = "Evidence can be approved only for a run that passed."
_RUN_NO_COMMIT = "The run did not report a commit, so its evidence cannot be bound."


def resolve_next_action(
    state: str,
    *,
    overlays: Iterable[str] = (),
    read_only: bool = False,
    repo_dirty: bool = False,
    deploy_enabled: bool = True,
    run_verdict: str | None = None,
    run_commit: str = "",
) -> NextAction:
    """Return exactly one next action for a requirement state."""
    row = _NEXT_ACTIONS.get(state)
    if row is None:
        raise ValueError(f"unknown requirement state: {state!r}")
    action_id, label, section = row
    enabled, reason = _enablement(
        action_id,
        overlays=overlays,
        read_only=read_only,
        repo_dirty=repo_dirty,
        deploy_enabled=deploy_enabled,
    )
    if run_verdict is not None and action_id == "evidence.approve" and enabled:
        enabled, reason = _evidence_run(run_verdict, run_commit)
    return NextAction(
        id=action_id,
        label=label,
        enabled=enabled,
        blocked_reason=reason,
        section=section,
    )


def _evidence_run(run_verdict: str, run_commit: str) -> tuple[bool, str]:
    """Evidence approval needs a passing run that reported a commit."""
    if run_verdict != "pass":
        return False, _RUN_NOT_PASSED
    if run_commit == "":
        return False, _RUN_NO_COMMIT
    return True, ""


def _enablement(
    action_id: str,
    *,
    overlays: Iterable[str],
    read_only: bool,
    repo_dirty: bool,
    deploy_enabled: bool,
) -> tuple[bool, str]:
    """Apply enablement rules in order. The first match wins."""
    if action_id in _INFORMATIONAL_ACTIONS:
        return False, ""
    if read_only:
        return False, _READ_ONLY_REASON
    if "l4_hold" in {name.strip() for name in overlays}:
        return False, _HOLD_REASON
    if repo_dirty and action_id in _DIRTY_BLOCKED_ACTIONS:
        return False, _DIRTY_REASON
    if action_id == "release" and not deploy_enabled:
        return False, _DEPLOY_OFF_REASON
    return True, ""
