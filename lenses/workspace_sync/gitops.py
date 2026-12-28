"""Allowlisted git helpers for workspace sync. No shell, no force-push."""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Any

from lenses.workspace_sync.scan import classify_porcelain_line, _path_from_porcelain

FORBIDDEN = frozenset({"push --force", "reset --hard", "clean -fdx"})


def run_git(repo: Path, args: list[str], *, timeout: int = 120) -> dict[str, Any]:
    joined = " ".join(args)
    if any(bad in joined for bad in FORBIDDEN) or "--force" in args:
        return {
            "ok": False,
            "error": "forbidden_git_action",
            "stdout": "",
            "stderr": "",
            "exit_code": -1,
        }
    try:
        r = subprocess.run(
            ["git", "-C", str(repo), *args],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        return {
            "ok": r.returncode == 0,
            "stdout": r.stdout or "",
            "stderr": r.stderr or "",
            "exit_code": r.returncode,
            "error": "" if r.returncode == 0 else (r.stderr or r.stdout or "git_failed"),
        }
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "error": "timeout",
            "stdout": "",
            "stderr": "",
            "exit_code": -1,
        }
    except OSError as exc:
        return {
            "ok": False,
            "error": str(exc),
            "stdout": "",
            "stderr": "",
            "exit_code": -1,
        }


def classified_stage_paths(repo: Path) -> list[str]:
    result = run_git(repo, ["status", "--porcelain"])
    paths: list[str] = []
    for line in (result.get("stdout") or "").splitlines():
        if not line.strip():
            continue
        bucket = classify_porcelain_line(line)
        if bucket in {"secret", "noise"}:
            continue
        path = _path_from_porcelain(line)
        if not path:
            continue
        ignored = run_git(repo, ["check-ignore", "-q", "--", path])
        if ignored.get("exit_code") == 0:
            continue
        paths.append(path)
    return paths


def default_branch(repo: Path) -> str:
    for name in ("main", "master"):
        check = run_git(repo, ["rev-parse", "--verify", name])
        if check.get("ok"):
            return name
    head = run_git(repo, ["rev-parse", "--abbrev-ref", "HEAD"])
    return str(head.get("stdout") or "main").strip() or "main"
