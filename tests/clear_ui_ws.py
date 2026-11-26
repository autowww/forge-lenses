"""Pytest helper for the clear UI requirements tests: the shared fixture workspace and a validate stub.

Import by bare name from a test in this directory::

    from clear_ui_ws import EXPECTED, build_workspace, use_file_check_validate
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

_BUILDER = Path(__file__).resolve().parent / "fixtures" / "clear_ui_workspace" / "build_workspace.py"
_spec = importlib.util.spec_from_file_location("clear_ui_build_workspace", _BUILDER)
assert _spec and _spec.loader
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)

EXPECTED: dict[str, tuple[str, str, str, str, bool]] = _mod.EXPECTED
DIRTY_REPOS: tuple[str, ...] = _mod.DIRTY_REPOS
ORPHAN_RUN: str = _mod.ORPHAN_RUN


def build_workspace(dest: Path) -> Path:
    """Build alpha and beta under *dest* (an empty directory) and return the workspace root."""
    return _mod.build(dest)


def _file_check(_repo_base: Path, _slug: str, change_dir: Path) -> bool:
    return bool(list(change_dir.glob("specs/**/*.md"))) and (change_dir / "proposal.md").is_file()


def use_file_check_validate(monkeypatch: Any) -> None:
    """Make OpenSpec validation deterministic.

    ``lenses.epic_spec_board`` shells out to the ``openspec`` CLI when it is on PATH and only falls back
    to a file check when it is not. The fixture changes are not full OpenSpec projects, so with the CLI
    present they would read as invalid and land in the wrong column. Tests pin the file check.
    """
    import lenses.epic_spec_board as board

    monkeypatch.setattr(board, "_openspec_validate_ok", _file_check)
    monkeypatch.setattr(board, "_VALIDATE_CACHE", {})
