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
) -> PhaseState:
    """Return the phase and state for one Spec Flow column."""
    key = column.strip().lower()
    overlay_names = {name.strip() for name in overlays}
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
