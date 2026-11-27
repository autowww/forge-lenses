"""Process node state from the ledger, and the process-map payload.

``node_states`` reads no file and writes nothing. ``events`` is oldest first.
The latest progress event decides which node is current.

``build_process`` reads the requirements list, each requirement's ledger, and
epic-run directories. It copies no request path into the payload.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Callable

from lenses.epic_apply.runner import epic_run_dir
from lenses.requirements.access import AccessFor, open_access
from lenses.requirements.ledger import read_events
from lenses.requirements.read_model import build_requirements_list, run_summary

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


_LANES: tuple[tuple[str, str], ...] = (
    ("people", "People"),
    ("agents", "Agents"),
    ("workcells", "Workcells"),
)

_NODE_VIEW: dict[str, tuple[str, str]] = {
    "define": ("Define outcome", "people"),
    "plan": ("Draft plan", "agents"),
    "approve": ("Approve plan", "people"),
    "assign": ("Prepare work", "agents"),
    "execute": ("Implement & run", "workcells"),
    "verify": ("Test & check docs", "agents"),
    "evidence": ("Accept evidence", "people"),
    "release": ("Approve release", "people"),
    "deploy": ("Deploy & verify", "workcells"),
}

_EDGES: tuple[tuple[tuple[str, str], ...], ...] = (
    (("from", "define"), ("to", "plan"), ("type", "handoff")),
    (("from", "plan"), ("to", "approve"), ("type", "handoff")),
    (("from", "approve"), ("to", "assign"), ("type", "handoff")),
    (("from", "assign"), ("to", "execute"), ("type", "handoff")),
    (("from", "execute"), ("to", "verify"), ("type", "handoff")),
    (("from", "verify"), ("to", "evidence"), ("type", "handoff")),
    (("from", "evidence"), ("to", "release"), ("type", "handoff")),
    (("from", "release"), ("to", "deploy"), ("type", "handoff")),
    (("from", "verify"), ("to", "assign"), ("type", "retry"), ("label", "Fix & retest")),
)

_PROCESS_PATH = "/api/agents/process"
_REQUEST_FILE = "workcell-request.json"

SendJson = Callable[[int, dict[str, Any]], None]


def _load_object(path: Path) -> dict[str, Any] | None:
    if not path.is_file():
        return None
    try:
        document = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(document, dict):
        return None
    return document


def _launch_pack(workspace_root: Path, run_slug: str) -> dict[str, Any]:
    request = _load_object(epic_run_dir(workspace_root, run_slug) / _REQUEST_FILE)
    if request is None:
        return {}
    launch = request.get("launch_pack")
    return launch if isinstance(launch, dict) else {}


def _blank(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip() == ""
    return False


def _repo_name(launch: dict[str, Any]) -> str:
    repo = launch.get("repo")
    if not isinstance(repo, str):
        return ""
    return repo.strip()


def _linked_slugs(workspace_root: Path, requirements: list[Any]) -> set[str]:
    slugs: set[str] = set()
    for item in requirements:
        if not isinstance(item, dict) or not isinstance(item.get("key"), str):
            continue
        for event in read_events(workspace_root, item["key"]):
            if event.get("type") != "run.linked":
                continue
            payload = event.get("payload")
            run_slug = payload.get("run_slug") if isinstance(payload, dict) else None
            if isinstance(run_slug, str):
                slugs.add(run_slug)
    return slugs


def _queues(
    workspace_root: Path, requirements: list[Any]
) -> dict[str, list[dict[str, Any]]]:
    queues: dict[str, list[dict[str, Any]]] = {node_id: [] for node_id in NODE_IDS}
    for item in requirements:
        if not isinstance(item, dict) or not isinstance(item.get("key"), str):
            continue
        states = {row["id"]: row for row in node_states(read_events(workspace_root, item["key"]))}
        current = next(
            (node_id for node_id in NODE_IDS if states[node_id]["state"] == "current"),
            "",
        )
        if current == "":
            continue
        queues[current].append(
            {
                "key": item["key"],
                "title": item["title"],
                "repo": item["repo"],
                "epic_id": item["epic_id"],
                "retries": states["assign"]["retries"],
                "failed": states["verify"]["state"] == "failed",
            }
        )
    for queue in queues.values():
        queue.sort(key=lambda row: row["key"])
    return queues


def _unlinked_runs(
    workspace_root: Path,
    *,
    caller: AccessFor,
    linked: set[str],
) -> list[dict[str, Any]]:
    root = Path(workspace_root) / ".lenses-local" / "epic-runs"
    if not root.is_dir():
        return []
    rows: list[dict[str, Any]] = []
    for child in root.iterdir():
        if not child.is_dir() or child.name in linked:
            continue
        summary = run_summary(workspace_root, child.name)
        if summary is None:
            continue
        launch = _launch_pack(workspace_root, child.name)
        if not _blank(launch.get("epic_id")):
            continue
        repo = _repo_name(launch)
        if repo and not caller(repo).can_read:
            continue
        rows.append(
            {
                "run_slug": child.name,
                "run_id": summary["run_id"],
                "verdict": summary["verdict"],
                "repo": repo,
                "commit": summary["commit"],
            }
        )
    rows.sort(key=lambda row: row["run_slug"])
    return rows


def build_process(
    workspace_root: Path,
    *,
    access_for: AccessFor | None = None,
) -> dict[str, Any]:
    """One process map. A requirement sits only on its current node."""
    caller = access_for if access_for is not None else open_access()
    requirements = build_requirements_list(workspace_root, access_for=caller)["requirements"]
    queues = _queues(workspace_root, requirements)
    return {
        "ok": True,
        "lanes": [{"id": lane_id, "label": label} for lane_id, label in _LANES],
        "nodes": [
            {
                "id": node_id,
                "label": _NODE_VIEW[node_id][0],
                "lane": _NODE_VIEW[node_id][1],
                "queue": queues[node_id],
            }
            for node_id in NODE_IDS
        ],
        "edges": [dict(edge) for edge in _EDGES],
        "unlinked_runs": _unlinked_runs(
            workspace_root,
            caller=caller,
            linked=_linked_slugs(workspace_root, requirements),
        ),
    }


def handle_process_get(
    *,
    workspace_root: Path,
    path: str,
    send_json: SendJson,
    access_for: AccessFor | None = None,
) -> bool:
    """Serve ``GET /api/agents/process``. Every other path is unanswered."""
    if path != _PROCESS_PATH:
        return False
    send_json(200, build_process(workspace_root, access_for=access_for))
    return True
