#!/usr/bin/env python3
"""Deterministic stand-in for the forge-workcells CLI in the clear UI fixture workspace.

Accepts the invocation ``lenses.epic_apply.runner`` makes::

    forge-workcells run --workcell <name> --request <request.json> --out-dir <dir>

and writes ``<dir>/workcell-result.json`` immediately. It runs no agent and changes no repository.

The verdict is ``pass`` unless ``<workspace>/.lenses-local/fake-workcell-mode`` contains ``fail``
(or ``crash`` to exit non-zero without a result). Tests write that file to choose the outcome.
It proves Studio's handling of a workcell result, not real execution.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path


def _head(repo_dir: Path) -> str:
    try:
        out = subprocess.run(
            ["git", "-C", str(repo_dir), "rev-parse", "HEAD"], capture_output=True, text=True, timeout=10
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return out.stdout.strip() if out.returncode == 0 else ""


def main() -> int:
    parser = argparse.ArgumentParser(prog="forge-workcells")
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run")
    run.add_argument("--workcell", required=True)
    run.add_argument("--request", required=True)
    run.add_argument("--out-dir", required=True)
    args = parser.parse_args()

    request_path = Path(args.request).resolve()
    request = json.loads(request_path.read_text(encoding="utf-8"))
    launch = request.get("launch_pack") if isinstance(request.get("launch_pack"), dict) else {}
    slug = str(launch.get("change_slug") or request_path.parent.name)
    repo = str(launch.get("repo") or "")

    # <workspace>/.lenses-local/epic-runs/<slug>/workcell-request.json
    workspace = request_path.parents[3]
    mode_file = workspace / ".lenses-local" / "fake-workcell-mode"
    mode = mode_file.read_text(encoding="utf-8").strip().lower() if mode_file.is_file() else "pass"
    if mode == "crash":
        print("fake workcell: crash requested", file=sys.stderr)
        return 3

    passed = mode != "fail"
    result = {
        "schema": "forge.workcell_result.v1",
        "ok": passed,
        "verdict": "pass" if passed else "fail",
        "failed_gate": "" if passed else "unit-tests",
        "summary": "14 of 14 tests passed" if passed else "2 of 14 tests failed",
        "forge_run_id": str(request.get("forge_run_id") or f"run-{slug}-fake"),
        "commit": _head(workspace / repo) if repo else "",
        "workcell": args.workcell,
        "fake": True,
    }
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "workcell-result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
