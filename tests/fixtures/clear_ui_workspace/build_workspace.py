#!/usr/bin/env python3
"""Build the clear UI fixture workspace: two Epic-profile repositories with a requirement in every state.

Used by pytest (``tests/clear_ui_ws.py``) and by the Playwright fixture Studio
(``lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh``), so both test layers see the same data.

    python3 build_workspace.py [--sessions] <empty destination directory>

``--sessions`` also writes two signed-in sessions (``FIXTURE_SESSIONS``) for the fixture Studio.

The expected phase, state and next action of every requirement is in ``EXPECTED`` below and in
``docs/prompts/fl-clear-ui-pdca/IMPLEMENTATION-MAP.md``. Nothing here is reachable from product code.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Every proposal declares its dual-wiki sides. Without the table, Lenses falls back to default handbook
# shells that it resolves under ~/Code, and the result would depend on the machine running the test.
_NO_HANDBOOK = "| docs/guide.md | none | no handbook side |"
_STALE_HANDBOOK = "| docs/guide.md | flsw | operator guide |"

# key -> (title, slug, change kind, charge status, run kind, dual-wiki row)
#   change kind: none | proposal | full | archived
#   run kind:    none | pending | fail | pass
ALPHA = {
    "M1E1": ("Capture the onboarding outcome", "", "none", "", "none", _NO_HANDBOOK),
    "M1E2": ("Search across repositories", "epic-m1e2", "proposal", "", "none", _NO_HANDBOOK),
    "M1E3": ("Export requirement evidence", "epic-m1e3", "full", "", "none", _NO_HANDBOOK),
    "M1E4": ("Notify owners on approval", "epic-m1e4", "full", "planned", "none", _NO_HANDBOOK),
    "M1E5": ("Rate-limit the public API", "epic-m1e5", "full", "in progress", "pending", _NO_HANDBOOK),
    "M1E6": ("Migrate settings storage", "epic-m1e6", "full", "in progress", "fail", _NO_HANDBOOK),
    "M1E7": ("Audit trail for approvals", "epic-m1e7", "full", "done", "pass", _NO_HANDBOOK),
    "M1E8": ("Retire the old importer", "epic-m1e8", "archived", "", "none", _NO_HANDBOOK),
}
BETA = {
    "M1E1": ("Sync labels from the tracker", "beta-m1e1", "full", "planned", "none", _NO_HANDBOOK),
    "M1E2": ("Cache build artifacts", "beta-m1e2", "full", "in progress", "pending", _NO_HANDBOOK),
    "M1E3": ("Publish the operator guide", "beta-m1e3", "full", "done", "pass", _STALE_HANDBOOK),
}
BETA_BLOCKED = ("M1E2", "Waiting for the artifact store credentials")
ORPHAN_RUN = "orphan-run-1"

# key -> (column, phase, state, next action id, next action enabled)
EXPECTED = {
    "alpha:M1E1": ("intent", "define", "draft", "plan.request", True),
    "alpha:M1E2": ("specify", "plan", "planning", "plan.wait", False),
    "alpha:M1E3": ("ready", "plan", "awaiting_approval", "plan.approve", True),
    "alpha:M1E4": ("charged", "build", "ready", "assign", True),
    "alpha:M1E5": ("apply", "build", "running", "run.follow", False),
    "alpha:M1E6": ("apply", "build", "blocked", "fix", True),
    "alpha:M1E7": ("verify", "review", "in_review", "evidence.approve", True),
    "alpha:M1E8": ("archived", "release", "closed", "none", False),
    "beta:M1E1": ("charged", "build", "ready", "assign", False),
    "beta:M1E2": ("apply", "build", "blocked", "fix", False),
    "beta:M1E3": ("verify", "review", "docs_stale", "docs.refresh", True),
}
DIRTY_REPOS = ("beta",)


def _write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def _git(repo: Path, *args: str) -> str:
    cmd = [
        "git", "-C", str(repo),
        "-c", "user.email=fixture@lenses.invalid", "-c", "user.name=fixture",
        "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main",
        *args,
    ]
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout.strip()


def _wbs(repo: str, epics: dict[str, tuple[str, ...]]) -> str:
    out = [f"# {repo.capitalize()} work breakdown", "", "## Milestone M1", "", f"First release of {repo}.", ""]
    for eid, row in epics.items():
        out += [
            f"#### Epic: {eid} — {row[0]}",
            "",
            f"Outcome: {row[0].lower()} is available to every operator of {repo}.",
            "",
        ]
    return "\n".join(out)


def _proposal(eid: str, title: str, wiki_row: str) -> str:
    return "\n".join(
        [
            f"# {title}",
            "",
            "## WBS Epic ID",
            "",
            eid,
            "",
            "## Why",
            "",
            f"Operators asked for this: {title.lower()}.",
            "",
            "## What changes",
            "",
            "- One new capability, described in the spec.",
            "",
            "## Acceptance criteria",
            "",
            "- The capability works for a signed-in operator.",
            "- A failure is reported with its cause.",
            "",
            "## Dual wiki",
            "",
            "| in-repo path | handbook shell | notes |",
            "|---|---|---|",
            wiki_row,
            "",
        ]
    )


def _spec(title: str) -> str:
    return "\n".join(
        [
            "## ADDED Requirements",
            "",
            f"### Requirement: {title}",
            "",
            f"The system SHALL provide this capability: {title.lower()}.",
            "",
            "#### Scenario: Operator uses the capability",
            "",
            "- **WHEN** a signed-in operator starts the action",
            "- **THEN** the result is recorded",
            "",
        ]
    )


_TASKS = "## 1. Implementation\n\n- [ ] 1.1 Add the capability\n- [ ] 1.2 Add its tests\n"


def _charge(epics: dict[str, tuple[str, ...]], blocked: tuple[str, str] | None) -> str:
    out = [
        "---",
        "date: 2026-11-26",
        "---",
        "",
        "# Charge",
        "",
        "## Active Epics",
        "",
        "| # | id | OpenSpec change | status | actor |",
        "|---|-----|-----------------|--------|-------|",
    ]
    n = 0
    for eid, (_title, slug, _kind, status, _run, _wiki) in epics.items():
        if not status:
            continue
        n += 1
        out.append(
            f"| {n} | [{eid}](../docs/requirements/WBS.md) | [{slug}](../openspec/changes/{slug}/) | {status} | builder |"
        )
    out.append("")
    if blocked:
        out += ["## Blockers", "", "| Epic | Blocker | Action |", "|---|---|---|", f"| {blocked[0]} | {blocked[1]} | Ask platform |", ""]
    return "\n".join(out)


def _build_repo(ws: Path, repo: str, epics: dict[str, tuple[str, ...]], blocked: tuple[str, str] | None) -> str:
    base = ws / repo
    _write(base / "README.md", f"# {repo}\n\nFixture repository for the clear UI tests.\n")
    _write(base / "docs" / "guide.md", f"# {repo} guide\n\nHow to operate {repo}.\n")
    _write(base / "docs" / "requirements" / "WBS.md", _wbs(repo, epics))
    _write(base / "openspec" / "config.yaml", "schema: forge-sdlc\n")
    _write(base / "forge" / "charge.md", _charge(epics, blocked))
    for eid, (title, slug, kind, _status, _run, wiki_row) in epics.items():
        if kind == "none":
            continue
        root = base / "openspec" / "changes"
        change = (root / "archive" / slug) if kind == "archived" else (root / slug)
        _write(change / "proposal.md", _proposal(eid, title, wiki_row))
        if kind in ("full", "archived"):
            _write(change / "specs" / "capability" / "spec.md", _spec(title))
            _write(change / "tasks.md", _TASKS)
    _git(base, "init", "--quiet")
    _git(base, "add", "-A")
    _git(base, "commit", "--quiet", "-m", "fixture: initial state")
    return _git(base, "rev-parse", "HEAD")


def _write_run(ws: Path, slug: str, repo: str, eid: str, kind: str, commit: str) -> None:
    if kind == "none":
        return
    run_dir = ws / ".lenses-local" / "epic-runs" / slug
    launch = {"change_slug": slug, "repo": repo}
    if eid:
        launch["epic_id"] = eid
    request = {
        "schema": "forge.workcell_request.v1",
        "workcell": "cursor_cli",
        "role": "implementation_worker",
        "mode": "approval_gated",
        "forge_run_id": f"run-{slug}-1",
        "launch_pack": launch,
    }
    _write(run_dir / "workcell-request.json", json.dumps(request, indent=2) + "\n")
    if kind == "pending":
        return
    passed = kind == "pass"
    result = {
        "schema": "forge.workcell_result.v1",
        "ok": passed,
        "verdict": "pass" if passed else "fail",
        "failed_gate": "" if passed else "unit-tests",
        "summary": "14 of 14 tests passed" if passed else "2 of 14 tests failed",
        "forge_run_id": f"run-{slug}-1",
        "commit": commit,
    }
    _write(run_dir / "workcell-result.json", json.dumps(result, indent=2) + "\n")


def build(dest: Path) -> Path:
    """Create the workspace under *dest* (which must be empty or absent) and return it."""
    ws = Path(dest).resolve()
    ws.mkdir(parents=True, exist_ok=True)
    if any(ws.iterdir()):
        raise RuntimeError(f"destination is not empty: {ws}")

    commits = {
        "alpha": _build_repo(ws, "alpha", ALPHA, None),
        "beta": _build_repo(ws, "beta", BETA, BETA_BLOCKED),
    }
    for repo, epics in (("alpha", ALPHA), ("beta", BETA)):
        for eid, (_title, slug, _kind, _status, run_kind, _wiki) in epics.items():
            _write_run(ws, slug, repo, eid, run_kind, commits[repo])
    _write_run(ws, ORPHAN_RUN, "alpha", "", "pass", commits["alpha"])

    # A handbook shell with no page for beta's guide, so beta:M1E3 has a declared and stale wiki side.
    _write(ws / "forge-lenses-website" / "website" / "index.html", "<!doctype html><title>Fixture handbook</title>\n")

    # The fake workcell, where lenses.epic_apply.runner looks for the real one.
    cli = ws / "forge-workcells" / ".venv" / "bin" / "forge-workcells"
    cli.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "bin" / "fake_workcell.py", cli)
    cli.chmod(0o755)

    # Dirty repositories: an untracked file after the first commit.
    for repo in DIRTY_REPOS:
        _write(ws / repo / "UNCOMMITTED.txt", "Left uncommitted on purpose by the fixture.\n")
    return ws


# Sessions the fixture Studio starts with, so an API spec can call as a named person. They matter only
# while a spec has written an access policy; without one, the workspace is open as before.
FIXTURE_SESSIONS = {
    "fixture-session-vera": "vera",
    "fixture-session-mel": "mel",
}


def write_fixture_sessions(ws: Path) -> Path:
    """Write the session file a Studio reads when it starts. Sessions last eight hours."""
    now = time.time()
    rows = {
        sid: {"login": login, "at": now, "auth_provider": "fixture"}
        for sid, login in FIXTURE_SESSIONS.items()
    }
    path = Path(ws) / ".lenses-local" / "lenses-sessions.json"
    _write(path, json.dumps(rows, indent=2, sort_keys=True) + "\n")
    return path


def main(argv: list[str]) -> int:
    args = [arg for arg in argv[1:] if arg != "--sessions"]
    if len(args) != 1:
        print(__doc__, file=sys.stderr)
        return 2
    ws = build(Path(args[0]))
    if "--sessions" in argv[1:]:
        write_fixture_sessions(ws)
    print(ws)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
