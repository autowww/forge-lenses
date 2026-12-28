"""Classify workspace git children for Workspace Sync."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any

NOISE_MARKERS = (
    "__pycache__/",
    ".firebase/",
    ".cursor/",
    "node_modules/",
    ".venv/",
    "test-results/",
    "playwright-report/",
)
GENERATED_PREFIXES = (
    "website/",
    "showcase/",
    "studio-server/static/",
    "cockpit_server/static/",
)
SECRET_MARKERS = (
    ".env",
    "bearer",
    "secret",
    "credentials",
    ".local-fleet-bearer.env",
)
SUBMODULE_NAMES = frozenset(
    {
        "kitchensink",
        "blueprints",
        "forge-lenses",
        "forge-fleet",
        "forge-lcdl",
        "forge-platform",
        "forge-intelligence",
        "forge-sti",
        "forge-dark-factory",
        "forge360",
    }
)


def _run_git(cwd: Path, *args: str, timeout: int = 30) -> tuple[int, str]:
    try:
        r = subprocess.run(
            ["git", "-C", str(cwd), *args],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        return r.returncode, (r.stdout or "").rstrip()
    except (OSError, subprocess.TimeoutExpired):
        return -1, ""


def _path_from_porcelain(line: str) -> str:
    if len(line) > 2 and line[2] == " ":
        path = line[3:]
    elif len(line) > 1 and line[1] == " ":
        path = line[2:]
    else:
        path = line[3:] if len(line) > 3 else line
    if " -> " in path:
        path = path.split(" -> ", 1)[1]
    return path.strip().strip('"')


def classify_porcelain_line(line: str) -> str:
    path = _path_from_porcelain(line)
    lowered = path.lower()
    if any(marker in lowered for marker in SECRET_MARKERS) or lowered.endswith(".env"):
        return "secret"
    if path.endswith(".pyc") or any(path.startswith(n) or f"/{n}" in f"/{path}" for n in NOISE_MARKERS):
        return "noise"
    if any(path.startswith(g) for g in GENERATED_PREFIXES):
        return "generated"
    base = path.split("/", 1)[0]
    if path in SUBMODULE_NAMES or base in SUBMODULE_NAMES:
        return "submodule"
    if line.startswith("??"):
        return "untracked"
    return "source"


def _ahead_behind(repo: Path) -> dict[str, Any]:
    rc, branch = _run_git(repo, "branch", "--show-current")
    info: dict[str, Any] = {
        "branch": branch if rc == 0 else "",
        "upstream": None,
        "ahead": None,
        "behind": None,
    }
    if not info["branch"]:
        return info
    rc, up = _run_git(repo, "rev-parse", "--abbrev-ref", "@{upstream}")
    if rc != 0 or not up:
        return info
    info["upstream"] = up
    rc, counts = _run_git(repo, "rev-list", "--left-right", "--count", f"{up}...HEAD")
    if rc == 0 and counts:
        parts = counts.split()
        if len(parts) == 2:
            info["behind"] = int(parts[0])
            info["ahead"] = int(parts[1])
    return info


def _submodule_drift(repo: Path) -> list[str]:
    if not (repo / ".gitmodules").is_file():
        return []
    rc, out = _run_git(repo, "submodule", "status", "--recursive")
    if rc != 0:
        return ["submodule_status_failed"]
    drift = []
    for line in out.splitlines():
        if line[:1] in {"+", "-", "U"}:
            drift.append(line.strip()[:220])
    return drift


def _publish_lag(workspace_root: Path, repo_name: str, head: str) -> dict[str, Any] | None:
    rec_path = workspace_root / "publish-record.json"
    if not rec_path.is_file():
        return None
    try:
        data = json.loads(rec_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"error": "publish_record_unreadable"}
    rec = (data.get("repos") or {}).get(repo_name)
    if not isinstance(rec, dict):
        return None
    published = str(rec.get("head") or "")
    return {
        "published_head": published,
        "published_at": data.get("updated_at"),
        "stale": bool(published and head and published != head),
    }


def scan_repo(repo: Path, workspace_root: Path, *, fetch: bool = False) -> dict[str, Any]:
    rc, inside = _run_git(repo, "rev-parse", "--is-inside-work-tree")
    if rc != 0 or inside != "true":
        return {"name": repo.name, "is_git": False}
    if fetch:
        _run_git(repo, "fetch", "origin", timeout=120)
    rc, head = _run_git(repo, "rev-parse", "HEAD")
    rc_p, porcelain = _run_git(repo, "status", "--porcelain")
    lines = [ln for ln in porcelain.splitlines() if ln.strip()] if rc_p == 0 else []
    buckets: dict[str, list[str]] = {
        "source": [],
        "untracked": [],
        "generated": [],
        "submodule": [],
        "noise": [],
        "secret": [],
    }
    for line in lines:
        buckets[classify_porcelain_line(line)].append(line[:200])
    ab = _ahead_behind(repo)
    rc_o, origin = _run_git(repo, "remote", "get-url", "origin")
    return {
        "name": repo.name,
        "path": str(repo),
        "is_git": True,
        "head": head if rc == 0 else "",
        "origin": origin if rc_o == 0 else "",
        "dirty": bool(lines),
        "ship_dirty": any(
            buckets[k] for k in ("source", "untracked", "submodule")
        ),
        "porcelain_count": len(lines),
        "buckets": {k: {"count": len(v), "sample": v[:8]} for k, v in buckets.items()},
        "secret_count": len(buckets["secret"]),
        "submodule_drift": _submodule_drift(repo),
        "publish": _publish_lag(workspace_root, repo.name, head if rc == 0 else ""),
        **ab,
    }


def scan_workspace_sync(
    workspace_root: Path,
    *,
    fetch: bool = False,
    park_repos: list[str] | None = None,
) -> dict[str, Any]:
    park = set(park_repos or [])
    repos: list[dict[str, Any]] = []
    if workspace_root.is_dir():
        for child in sorted(workspace_root.iterdir(), key=lambda p: p.name.lower()):
            if not child.is_dir() or child.name.startswith("."):
                continue
            info = scan_repo(child, workspace_root, fetch=fetch)
            if not info.get("is_git"):
                continue
            info["parked"] = child.name in park
            repos.append(info)
    dirty = [r for r in repos if r.get("dirty")]
    return {
        "ok": True,
        "workspace_root": str(workspace_root),
        "fetch": fetch,
        "repos": repos,
        "summary": {
            "repo_count": len(repos),
            "dirty_count": len(dirty),
            "ahead_count": sum(1 for r in repos if (r.get("ahead") or 0) > 0),
            "behind_count": sum(1 for r in repos if (r.get("behind") or 0) > 0),
            "secret_repos": [r["name"] for r in repos if r.get("secret_count")],
            "no_origin": [r["name"] for r in repos if not r.get("origin")],
            "publish_stale": [
                r["name"] for r in repos if (r.get("publish") or {}).get("stale")
            ],
        },
    }
