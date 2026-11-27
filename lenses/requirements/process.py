"""Process node state from the ledger.

``node_states`` reads no file and writes nothing. ``events`` is oldest first.
The latest progress event decides which node is current.
"""

from __future__ import annotations

from typing import Any

NODE_IDS: tuple[str, ...] = (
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

_CURRENT_FOR: dict[str, str] = {
    "requirement.created": "define",
    "plan.requested": "plan",
    "plan.approved": "assign",
    "run.assigned": "execute",
    "run.linked": "execute",
    "fix.requested": "execute",
    "evidence.approved": "release",
    "release.requested": "deploy",
}


def node_states(events: list[Any]) -> list[dict[str, Any]]:
    """One row per process node. Non-progress events change nothing."""
    latest_type: str | None = None
    fix_count = 0
    for event in events:
        if not isinstance(event, dict):
            continue
        event_type = event.get("type")
        if not isinstance(event_type, str) or event_type not in _CURRENT_FOR:
            continue
        latest_type = event_type
        if event_type == "fix.requested":
            fix_count += 1

    if latest_type is None:
        return [{"id": node_id, "state": "idle", "retries": 0} for node_id in NODE_IDS]

    current = _CURRENT_FOR[latest_type]
    current_index = NODE_IDS.index(current)
    fixing = latest_type == "fix.requested"
    rows: list[dict[str, Any]] = []
    for index, node_id in enumerate(NODE_IDS):
        if index == current_index:
            state = "current"
        elif fixing and node_id == "assign":
            state = "retried"
        elif fixing and node_id == "verify":
            state = "failed"
        elif index < current_index:
            state = "done"
        else:
            state = "idle"
        retries = fix_count if node_id == "assign" else 0
        rows.append({"id": node_id, "state": state, "retries": retries})
    return rows
