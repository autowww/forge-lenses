"""Build ``forge.workcell_request.v1`` for Spec Flow Apply."""

from __future__ import annotations

from pathlib import Path
from typing import Any


def _workcells_available(workspace_root: Path) -> bool:
    wc = workspace_root / "forge-workcells"
    if (wc / ".venv" / "bin" / "forge-workcells").is_file():
        return True
    return (wc / "src" / "forge_workcells").is_dir()


def build_workcell_request(
    *,
    workspace_root: Path,
    epic_id: str,
    change_slug: str,
    openspec_dir: Path,
    repo_hint: str,
    spec_excerpt: str,
    wbs_rel: str,
    story_id: str = "",
    task_id: str = "",
    repair_of: str = "",
) -> dict[str, Any]:
    """Return a ``forge.workcell_request.v1`` document for Epic Apply."""
    workcell = "cursor_cli" if _workcells_available(workspace_root) else "local_llm_worker"
    launch: dict[str, Any] = {
        "epic_id": epic_id.strip().upper(),
        "change_slug": change_slug,
        "openspec_dir": str(openspec_dir),
        "repo": repo_hint,
        "wbs_rel": wbs_rel,
        "spec_excerpt": (spec_excerpt or "")[:8000],
    }
    if story_id.strip():
        launch["story_id"] = story_id.strip()
    if task_id.strip():
        launch["task_id"] = task_id.strip()
    if repair_of.strip():
        launch["repair_of"] = repair_of.strip()
    return {
        "schema": "forge.workcell_request.v1",
        "workcell": workcell,
        "role": "implementation_worker",
        "mode": "approval_gated",
        "launch_pack": launch,
    }
