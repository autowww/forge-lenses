"""Record a plan or evidence approval bound to what the approver saw.

A plan approval is bound to the two revisions. An evidence approval is also
bound to the run and the commit. A refusal appends nothing. The revision
check and the availability check raise ``ActionRefused`` and are shared.
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any

from lenses.requirements.ledger import append_event

_MISSING_DETAIL = (
    "This action needs the requirement revision and the plan revision it was decided on."
)
_STALE_DETAIL = "The requirement or its plan changed since this page was loaded."
_PLAN_UNAVAILABLE = "This requirement is not waiting for plan approval."
_EVIDENCE_UNAVAILABLE = "This requirement is not waiting for evidence approval."
_MISSING_EVIDENCE = "This action needs the run and the commit the evidence belongs to."
_RUN_NOT_PASSED = "Evidence can be approved only for a run that passed."
_RUN_NO_COMMIT = "The run did not report a commit, so its evidence cannot be bound."
_STALE_EVIDENCE = "A different run or commit is current for this requirement."


class ActionRefused(Exception):
    """A mutation refused before anything is written.

    ``as_body`` is the JSON the HTTP layer sends with ``status``.
    """

    status: int
    error: str
    detail: str
    extra: dict[str, Any]

    def __init__(
        self,
        status: int,
        error: str,
        detail: str,
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(detail)
        self.status = status
        self.error = error
        self.detail = detail
        self.extra = {} if extra is None else extra

    def as_body(self) -> dict[str, Any]:
        return {"ok": False, "error": self.error, "detail": self.detail, **self.extra}


def approve_plan(
    workspace_root: Path,
    record: dict[str, Any],
    *,
    requirement_revision: Any,
    plan_revision: Any,
    actor: str,
    idempotency_key: str = "",
    correlation_id: str = "",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Append one ``plan.approved`` event, or refuse without writing."""
    _require_revisions(record, requirement_revision, plan_revision)
    _require_action(record, "plan.approve", unavailable_detail=_PLAN_UNAVAILABLE)
    return append_event(
        workspace_root,
        record["key"],
        type="plan.approved",
        actor=actor,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        run_id="",
        commit="",
        correlation_id=correlation_id,
        idempotency_key=idempotency_key,
        now=now,
    )


def approve_evidence(
    workspace_root: Path,
    record: dict[str, Any],
    *,
    requirement_revision: Any,
    plan_revision: Any,
    run_id: Any,
    commit: Any,
    actor: str,
    idempotency_key: str = "",
    correlation_id: str = "",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Append one ``evidence.approved`` event, or refuse without writing."""
    _require_revisions_present(requirement_revision, plan_revision)
    if not _nonempty_str(run_id) or not _nonempty_str(commit):
        raise ActionRefused(400, "missing_evidence", _MISSING_EVIDENCE)
    _require_revisions_current(record, requirement_revision, plan_revision)
    _require_action(record, "evidence.approve", unavailable_detail=_EVIDENCE_UNAVAILABLE)
    run = record.get("run")
    if not isinstance(run, dict) or run.get("verdict") != "pass":
        raise ActionRefused(409, "run_not_passed", _RUN_NOT_PASSED)
    bound_commit = run.get("commit")
    if not _nonempty_str(bound_commit):
        raise ActionRefused(409, "run_has_no_commit", _RUN_NO_COMMIT)
    bound_run_id = run.get("run_id")
    if run_id != bound_run_id or commit != bound_commit:
        raise ActionRefused(
            409,
            "stale_evidence",
            _STALE_EVIDENCE,
            {"current": {"run_id": bound_run_id, "commit": bound_commit}},
        )
    return append_event(
        workspace_root,
        record["key"],
        type="evidence.approved",
        actor=actor,
        requirement_revision=record["requirement_revision"],
        plan_revision=record["plan_revision"],
        run_id=bound_run_id,
        commit=bound_commit,
        correlation_id=correlation_id,
        idempotency_key=idempotency_key,
        now=now,
    )


def _nonempty_str(value: Any) -> bool:
    return isinstance(value, str) and value != ""


def _require_revisions(
    record: dict[str, Any],
    requirement_revision: Any,
    plan_revision: Any,
) -> None:
    """Refuse a missing revision, then a revision that differs from the record."""
    _require_revisions_present(requirement_revision, plan_revision)
    _require_revisions_current(record, requirement_revision, plan_revision)


def _require_revisions_present(requirement_revision: Any, plan_revision: Any) -> None:
    if not _nonempty_str(requirement_revision):
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)
    if not _nonempty_str(plan_revision):
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)


def _require_revisions_current(
    record: dict[str, Any],
    requirement_revision: Any,
    plan_revision: Any,
) -> None:
    if (
        requirement_revision != record["requirement_revision"]
        or plan_revision != record["plan_revision"]
    ):
        raise ActionRefused(
            409,
            "stale_revision",
            _STALE_DETAIL,
            {
                "current": {
                    "requirement_revision": record["requirement_revision"],
                    "plan_revision": record["plan_revision"],
                }
            },
        )


def _require_action(
    record: dict[str, Any],
    action_id: str,
    *,
    unavailable_detail: str,
) -> None:
    """Refuse unless the record's next action is this one and it is enabled."""
    action = record["next_action"]
    if action["id"] == action_id and action["enabled"] is True:
        return
    reason = action["blocked_reason"]
    detail = reason if isinstance(reason, str) and reason != "" else unavailable_detail
    raise ActionRefused(409, "action_not_available", detail, {"next_action": action})
