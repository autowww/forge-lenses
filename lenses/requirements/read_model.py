"""List every requirement in a workspace with its phase, state and next action.

Columns come from the Spec Flow board. Phases and actions come from ``phase.py``.
This module does not re-derive either.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

from lenses.epic_apply.runner import epic_run_dir, load_workcell_result
from lenses.epic_spec_board import build_epic_spec_board_payload
from lenses.requirements.access import AccessFor, open_access
from lenses.requirements.approvals import (
    approvals_from,
    evidence_is_approved,
    plan_approval_is_outdated,
)
from lenses.requirements.keys import make_key, split_key
from lenses.requirements.ledger import read_events
from lenses.requirements.phase import PHASES, map_column, resolve_next_action
from lenses.requirements.revisions import revisions_for
from lenses.scan import git_info

__all__ = [
    "build_requirements_list",
    "discover_repos",
    "make_key",
    "requirement_item",
    "run_slug_for",
    "run_summary",
    "split_key",
]

_PASS_VERDICTS = frozenset({"pass", "passed", "ok", "success", "green"})
_FAIL_VERDICTS = frozenset({"fail", "failed", "error", "red", "blocked"})
_REQUEST_FILE = "workcell-request.json"


def discover_repos(workspace_root: Path) -> list[dict[str, Any]]:
    """Non-hidden child directories that contain ``docs/requirements/WBS.md``."""
    root = Path(workspace_root)
    found: list[dict[str, Any]] = []
    if not root.is_dir():
        return found
    for child in root.iterdir():
        if not child.is_dir() or child.name.startswith("."):
            continue
        if not (child / "docs" / "requirements" / "WBS.md").is_file():
            continue
        found.append(
            {
                "name": child.name,
                "wbs_rel": f"{child.name}/docs/requirements/WBS.md",
            }
        )
    found.sort(key=lambda row: row["name"])
    return found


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


def _text(document: dict[str, Any] | None, *names: str) -> str:
    if not document:
        return ""
    for name in names:
        value = document.get(name)
        if value is None:
            continue
        text = str(value).strip()
        if text:
            return text
    return ""


def _verdict(result: dict[str, Any] | None) -> str:
    """Pending is decided by the caller, when a request exists and a result does not."""
    if result is None:
        return "pending"
    ok = result.get("ok")
    if isinstance(ok, bool):
        return "pass" if ok else "fail"
    token = _text(result, "verdict", "status").lower()
    if token in _PASS_VERDICTS:
        return "pass"
    if token in _FAIL_VERDICTS:
        return "fail"
    return "unknown"


def run_summary(workspace_root: Path, change_slug: str) -> dict[str, Any] | None:
    """Run summary for one change slug, or ``None`` when nothing was recorded."""
    run_dir = epic_run_dir(workspace_root, change_slug)
    request_path = run_dir / _REQUEST_FILE
    request = _load_object(request_path)
    result = load_workcell_result(run_dir)
    if request is None and result is None:
        return None
    slug = (change_slug or "").strip()
    return {
        "run_id": _text(result, "forge_run_id") or _text(request, "forge_run_id") or slug,
        "verdict": "pending" if result is None else _verdict(result),
        "gate": _text(result, "failed_gate", "gate"),
        "commit": _text(result, "commit", "head_commit"),
        "request_path": _workspace_relative(workspace_root, request_path) if request is not None else "",
    }


def run_slug_for(workspace_root: Path, key: str, change_slug: str) -> str:
    """``run_slug`` of the newest ``run.linked`` event, or ``change_slug`` when there is none."""
    slug = change_slug
    for event in read_events(workspace_root, key):
        if event.get("type") != "run.linked":
            continue
        payload = event.get("payload")
        if isinstance(payload, dict) and isinstance(payload.get("run_slug"), str):
            slug = payload["run_slug"]
    return slug


def _workspace_relative(workspace_root: Path, path: Path) -> str:
    """Path as the workspace sees it. An absolute host path never leaves the server."""
    try:
        return path.resolve().relative_to(Path(workspace_root).resolve()).as_posix()
    except ValueError:
        return path.name


def _display_title(title: str, epic_id: str) -> str:
    """Drop a leading ``Epic: <id>`` and the dash or colon that follows it."""
    raw = (title or "").strip()
    if epic_id:
        match = re.match(rf"(?i)^Epic:\s*{re.escape(epic_id)}[\s:\-—–]*(.*)$", raw)
        if match is not None:
            rest = match.group(1).strip()
            return rest or epic_id
    return raw or epic_id


def _change_dir(workspace_root: Path, repo: str, card: dict[str, Any]) -> Path | None:
    relative = str(card.get("change_path") or "").replace("\\", "/").strip().strip("/")
    if not relative:
        return None
    return Path(workspace_root) / repo / relative


def requirement_item(
    workspace_root: Path,
    repo: str,
    wbs_rel: str,
    card: dict[str, Any],
    *,
    repo_dirty: bool,
    read_only: bool,
    deploy_enabled: bool,
) -> dict[str, Any]:
    """One list item from one Spec Flow card."""
    epic_id = str(card.get("epic_id") or "")
    column = str(card.get("column") or "")
    overlays = [str(name) for name in (card.get("overlays") or [])]
    change_slug = str(card.get("change_slug") or "")
    revisions = revisions_for(
        Path(workspace_root) / wbs_rel,
        epic_id,
        _change_dir(workspace_root, repo, card),
    )
    run_slug = run_slug_for(workspace_root, make_key(repo, epic_id), change_slug)
    summary = run_summary(workspace_root, run_slug) if run_slug else None
    column_name = column.strip().lower()
    gate_failed = False
    evidence_approved = False
    plan_approval_outdated = False
    if column_name == "apply" and change_slug:
        gate_failed = summary is not None and summary["verdict"] == "fail"
    elif column_name in {"verify", "charged"}:
        approvals = approvals_from(
            read_events(workspace_root, make_key(repo, epic_id)),
            requirement_revision=revisions["requirement_revision"],
            plan_revision=revisions["plan_revision"],
            run=summary,
        )
        if column_name == "verify":
            evidence_approved = evidence_is_approved(approvals)
        else:
            plan_approval_outdated = plan_approval_is_outdated(approvals)
    mapped = map_column(
        column,
        overlays=overlays,
        gate_failed=gate_failed,
        evidence_approved=evidence_approved,
        rollout_complete=False,
        plan_approval_outdated=plan_approval_outdated,
    )
    action = resolve_next_action(
        mapped.state,
        overlays=overlays,
        read_only=read_only,
        repo_dirty=repo_dirty,
        deploy_enabled=deploy_enabled,
        run_verdict="" if summary is None else str(summary["verdict"]),
        run_commit="" if summary is None else str(summary["commit"]),
    )
    return {
        "key": make_key(repo, epic_id),
        "epic_id": epic_id,
        "repo": repo,
        "wbs_rel": wbs_rel,
        "title": _display_title(str(card.get("title") or ""), epic_id),
        "column": column,
        "phase": mapped.phase,
        "state": mapped.state,
        "state_label": mapped.label,
        "overlays": overlays,
        "change_slug": change_slug,
        "agent": str(card.get("actor") or ""),
        "next_action": action.as_dict(),
        "needs_you": action.enabled,
        "requirement_revision": revisions["requirement_revision"],
        "plan_revision": revisions["plan_revision"],
    }


def _generated_at(now: datetime | None) -> str:
    instant = now if now is not None else datetime.now(timezone.utc)
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=timezone.utc)
    else:
        instant = instant.astimezone(timezone.utc)
    return instant.strftime("%Y-%m-%dT%H:%M:%SZ")


def _repo_dirty(workspace_root: Path, name: str) -> bool:
    info = git_info(Path(workspace_root) / name)
    return bool(info.is_repo and info.dirty)


def build_requirements_list(
    workspace_root: Path,
    *,
    repo_filter: Iterable[str] | None = None,
    read_only: bool = False,
    deploy_enabled: bool = True,
    now: datetime | None = None,
    access_for: AccessFor | None = None,
) -> dict[str, Any]:
    """The ``GET /api/requirements`` payload. Leaf A06 adds the HTTP layer."""
    root = Path(workspace_root)
    allowed = None if repo_filter is None else set(repo_filter)
    caller = access_for if access_for is not None else open_access(read_only)
    repos: list[dict[str, Any]] = []
    requirements: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []
    for found in discover_repos(root):
        name = str(found["name"])
        if allowed is not None and name not in allowed:
            continue
        access = caller(name)
        if not access.can_read:
            continue
        wbs_rel = str(found["wbs_rel"])
        try:
            payload = build_epic_spec_board_payload(root, repo_hint=name, wbs_rel=wbs_rel)
        except Exception as exc:
            errors.append({"repo": name, "error": type(exc).__name__})
            continue
        profile = str(payload.get("profile") or "")
        dirty = _repo_dirty(root, name)
        repos.append(
            {
                "name": name,
                "wbs_rel": wbs_rel,
                "profile": profile,
                "dirty": dirty,
                "can_mutate": access.can_mutate,
            }
        )
        if profile != "epic":
            continue
        for card in payload.get("cards") or []:
            requirements.append(
                requirement_item(
                    root,
                    name,
                    wbs_rel,
                    card,
                    repo_dirty=dirty,
                    read_only=not access.can_mutate,
                    deploy_enabled=deploy_enabled,
                )
            )
    return {
        "ok": True,
        "generated_at": _generated_at(now),
        "phases": [{"id": phase_id, "label": label} for phase_id, label in PHASES],
        "repos": repos,
        "requirements": requirements,
        "errors": errors,
        "can_mutate": any(row["can_mutate"] for row in repos),
    }
