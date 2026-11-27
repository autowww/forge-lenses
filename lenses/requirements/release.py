"""Release state and the request that records one.

``derive_release_state`` reads no file and writes nothing. ``request_release``
appends one ledger event and returns. Neither imports the deploy orchestrator.
The first matching rule wins.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.requirements.approvals import ActionRefused, _require_action, _require_revisions
from lenses.requirements.ledger import append_event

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


_NOT_WAITING = "This requirement is not waiting for a release."
_DOCS_STALE = "Documentation is stale, so this requirement cannot be released."
_EVIDENCE_REQUIRED = "Release needs evidence that is still valid for this run."
_COMMIT_MISMATCH = "Evidence for another commit cannot authorize this release."


def request_release(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Append one ``release.requested`` event, or refuse without writing.

    The caller holds the decision lock. This returns before that lock is
    released and does not start a deploy.
    """
    _require_revisions(
        record,
        body.get("requirement_revision"),
        body.get("plan_revision"),
    )
    _require_action(record, "release", unavailable_detail=_NOT_WAITING)
    wiki = record.get("dual_wiki")
    if isinstance(wiki, dict) and wiki.get("stale") is True:
        raise ActionRefused(409, "docs_stale", _DOCS_STALE)
    evidence = _newest_valid_evidence(record.get("approvals"))
    if evidence is None:
        raise ActionRefused(409, "evidence_required", _EVIDENCE_REQUIRED)
    if body.get("commit") != evidence.get("commit"):
        raise ActionRefused(409, "evidence_commit_mismatch", _COMMIT_MISMATCH)
    append_event(
        workspace_root,
        record["key"],
        type="release.requested",
        actor=actor,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        run_id=evidence["run_id"],
        commit=evidence["commit"],
        idempotency_key=idempotency_key,
        payload={},
    )


def release_snapshot(events: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The newest ``release.requested`` event as ``state``, ``run_id`` and ``commit``.

    ``state`` is ``derive_release_state(requested=True)``. With no orchestrator
    status and no orchestrator event that state is ``requested``.
    """
    newest: dict[str, Any] | None = None
    for event in events:
        if isinstance(event, dict) and event.get("type") == "release.requested":
            newest = event
    if newest is None:
        return None
    return {
        "state": derive_release_state(requested=True),
        "run_id": newest.get("run_id"),
        "commit": newest.get("commit"),
    }


def _newest_valid_evidence(approvals: Any) -> dict[str, Any] | None:
    """The newest approvals row that is evidence and still valid."""
    if not isinstance(approvals, list):
        return None
    for row in reversed(approvals):
        if (
            isinstance(row, dict)
            and row.get("kind") == "evidence"
            and row.get("valid") is True
        ):
            return row
    return None
