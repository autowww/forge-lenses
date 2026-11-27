"""Record a plan approval bound to the revisions the approver saw.

A refusal appends nothing. The revision check and the availability check
raise ``ActionRefused`` and are shared with evidence approval.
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


def _require_revisions(
    record: dict[str, Any],
    requirement_revision: Any,
    plan_revision: Any,
) -> None:
    """Refuse a missing revision, then a revision that differs from the record."""
    if not isinstance(requirement_revision, str) or requirement_revision == "":
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)
    if not isinstance(plan_revision, str) or plan_revision == "":
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)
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
