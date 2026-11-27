"""Derive one production release state from a request and an orchestrator row.

Pure: reads no file, writes nothing, and does not import the deploy orchestrator.
The first matching rule wins.
"""

from __future__ import annotations

RELEASE_STATES: tuple[str, ...] = (
    "requested",
    "awaiting_reply",
    "queued",
    "running",
    "verifying",
    "complete",
    "failed",
    "rolled_back",
)

_FAILED_STATUSES = frozenset({"deploy_failed", "promote_failed", "failed"})
_SUCCESS_STATUSES = frozenset({"complete", "deployed", "promoted"})
_VERIFYING_STATUSES = frozenset({"complete", "deployed", "promoted", "verifying", "promoting"})
_RUNNING_STATUSES = frozenset({"deploying", "running"})
_QUEUED_STATUSES = frozenset({"pending", "queued"})
_NAMED_STATUSES = frozenset({"awaiting_reply", "requested"})
_SUCCESS_EVENTS = frozenset({"deploy", "promote"})


def derive_release_state(
    *,
    requested: bool = False,
    reply_pending: bool = False,
    orchestrator_status: str = "",
    orchestrator_event: str = "",
    orchestrator_ok: bool | None = None,
) -> str | None:
    """Return one of the eight production states, or None when nothing was requested."""
    status = orchestrator_status.strip()
    event = orchestrator_event.strip()
    success_event = event in _SUCCESS_EVENTS

    if event == "rollback" or status == "rolled_back":
        return "rolled_back"
    if status in _FAILED_STATUSES or (success_event and orchestrator_ok is False):
        return "failed"
    if status in _SUCCESS_STATUSES and success_event and orchestrator_ok is True:
        return "complete"
    if status in _VERIFYING_STATUSES:
        return "verifying"
    if status in _RUNNING_STATUSES:
        return "running"
    if status in _QUEUED_STATUSES:
        return "queued"
    if status in _NAMED_STATUSES:
        return status
    if status:
        return "queued"
    if reply_pending:
        return "awaiting_reply"
    if requested:
        return "requested"
    return None
