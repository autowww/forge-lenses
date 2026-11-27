"""Full record of one requirement: its list item plus hub detail.

Phase, state, next action and revisions come from ``requirement_item``.
This module does not re-derive them. Leaf A06 adds the HTTP layer.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.epic_spec_board import build_epic_hub_payload, build_epic_spec_board_payload
from lenses.requirements.access import AccessFor, open_access
from lenses.requirements.approvals import approvals_from
from lenses.requirements.ledger import read_events
from lenses.requirements.phase import SECTIONS, section_for_phase
from lenses.requirements.read_model import (
    discover_repos,
    requirement_item,
    run_slug_for,
    run_summary,
    split_key,
)
from lenses.requirements.release import release_snapshot
from lenses.scan import git_info


def build_requirement_record(
    workspace_root: Path,
    key: str,
    *,
    read_only: bool = False,
    deploy_enabled: bool = True,
    access_for: AccessFor | None = None,
) -> dict[str, Any]:
    """The ``GET /api/requirements/{key}`` payload. Errors are dicts, never raised."""
    try:
        repo, epic_id = split_key(key)
    except ValueError:
        return {
            "ok": False,
            "error": "invalid_key",
            "detail": f"Invalid requirement key {key!r}.",
        }

    root = Path(workspace_root)
    caller = access_for if access_for is not None else open_access(read_only)
    access = caller(repo)
    found = _known_repo(root, repo) if access.can_read else None
    if found is None:
        return {
            "ok": False,
            "error": "requirement_not_found",
            "detail": f"No requirements repository is named {repo}.",
        }

    wbs_rel = str(found["wbs_rel"])
    board = build_epic_spec_board_payload(root, repo_hint=repo, wbs_rel=wbs_rel)
    card = _card_for(board.get("cards") or [], epic_id)
    if card is None:
        return {
            "ok": False,
            "error": "requirement_not_found",
            "detail": f"Repository {repo} has no requirement {epic_id}.",
        }

    name = str(found["name"])
    dirty = _repo_dirty(root, name)
    item = requirement_item(
        root,
        name,
        wbs_rel,
        card,
        repo_dirty=dirty,
        read_only=not access.can_mutate,
        deploy_enabled=deploy_enabled,
    )
    hub = build_epic_hub_payload(root, repo_hint=name, wbs_rel=wbs_rel, epic_id=epic_id)
    slug = run_slug_for(root, str(item["key"]), str(item.get("change_slug") or ""))
    run = run_summary(root, slug) if slug else None
    events = read_events(root, str(item["key"]))
    return {
        **item,
        "ok": True,
        "outcome": str(hub.get("proposal_excerpt") or ""),
        "spec_excerpt": str(hub.get("spec_excerpt") or ""),
        "validate_ok": bool(hub.get("validate_ok")),
        "validate_summary": str(hub.get("validate_summary") or ""),
        "size_gate": _dict_field(hub, "size_gate"),
        "dual_wiki": _dict_field(hub, "dual_wiki"),
        "run": run,
        "element_url": card.get("element_url"),
        "repo_dirty": dirty,
        "sections": _sections(str(item["phase"])),
        "approvals": approvals_from(
            events,
            requirement_revision=str(item["requirement_revision"]),
            plan_revision=str(item["plan_revision"]),
            run=run,
        ),
        "events": [
            {name: value for name, value in event.items() if name != "idempotency_key"}
            for event in events
        ],
        "release": release_snapshot(events),
        "can_mutate": access.can_mutate,
    }


def _known_repo(workspace_root: Path, repo: str) -> dict[str, Any] | None:
    """Match a split key against discovered repositories. Never treats the key as a path."""
    for row in discover_repos(workspace_root):
        if row["name"] == repo:
            return row
    return None


def _card_for(cards: list[Any], epic_id: str) -> dict[str, Any] | None:
    for card in cards:
        if not isinstance(card, dict):
            continue
        if str(card.get("epic_id") or "").upper() == epic_id:
            return card
    return None


def _repo_dirty(workspace_root: Path, name: str) -> bool:
    info = git_info(workspace_root / name)
    return bool(info.is_repo and info.dirty)


def _dict_field(payload: dict[str, Any], name: str) -> dict[str, Any]:
    value = payload.get(name)
    if isinstance(value, dict):
        return value
    return {}


def _sections(phase: str) -> list[dict[str, Any]]:
    current = section_for_phase(phase)
    return [
        {
            "id": section_id,
            "label": label,
            "phase": phase_id,
            "current": section_id == current,
        }
        for section_id, phase_id, label in SECTIONS
    ]
