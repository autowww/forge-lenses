"""Write workcell request and optionally invoke sibling forge-workcells."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from lenses.epic_apply.request_builder import build_workcell_request


def epic_run_dir(workspace_root: Path, change_slug: str) -> Path:
    slug = (change_slug or "unknown").strip().replace("/", "-")
    return workspace_root.resolve() / ".lenses-local" / "epic-runs" / slug


def _find_workcells_cmd(workspace_root: Path) -> tuple[Path | None, list[str], dict[str, str]]:
    wc_root = workspace_root / "forge-workcells"
    if not wc_root.is_dir():
        return None, [], {}
    env = os.environ.copy()
    env["PYTHONPATH"] = (
        str(wc_root / "src")
        + os.pathsep
        + str(workspace_root / "forge-lcdl" / "src")
        + os.pathsep
        + env.get("PYTHONPATH", "")
    )
    venv_cli = wc_root / ".venv" / "bin" / "forge-workcells"
    if venv_cli.is_file():
        return wc_root, [str(venv_cli)], env
    py = wc_root / ".venv" / "bin" / "python3"
    if py.is_file():
        return wc_root, [str(py), "-m", "forge_workcells.cli"], env
    return wc_root, [sys.executable, "-m", "forge_workcells.cli"], env


def load_workcell_result(run_dir: Path) -> dict[str, Any] | None:
    for name in ("workcell-result.json", "result.json"):
        p = run_dir / name
        if not p.is_file():
            continue
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(doc, dict):
            return doc
    return None


def run_epic_apply(
    workspace_root: Path,
    *,
    repo_hint: str,
    wbs_rel: str,
    epic_id: str,
    change_slug: str,
    openspec_dir: Path,
    spec_excerpt: str,
    invoke_workcell: bool = True,
    story_id: str = "",
    task_id: str = "",
    repair_of: str = "",
) -> dict[str, Any]:
    """Persist request JSON; optionally run forge-workcells when present."""
    wr = workspace_root.resolve()
    eid = epic_id.strip().upper()
    slug = (change_slug or "").strip()
    if not slug:
        return {"ok": False, "error": "change_slug_required", "epic_id": eid}

    run_dir = epic_run_dir(wr, slug)
    run_dir.mkdir(parents=True, exist_ok=True)
    request = build_workcell_request(
        workspace_root=wr,
        epic_id=eid,
        change_slug=slug,
        openspec_dir=openspec_dir,
        repo_hint=repo_hint,
        spec_excerpt=spec_excerpt,
        wbs_rel=wbs_rel,
        story_id=story_id,
        task_id=task_id,
        repair_of=repair_of,
    )
    req_path = run_dir / "workcell-request.json"
    req_path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")

    wc_root, wc_argv, env = _find_workcells_cmd(wr)
    if not wc_root or not wc_argv[0] or not Path(wc_argv[0]).exists() and wc_argv[0] != sys.executable:
        if not (wc_root and (wc_root / "src" / "forge_workcells").is_dir()):
            return {
                "ok": True,
                "epic_id": eid,
                "change_slug": slug,
                "request_path": str(req_path),
                "workcell_unavailable": True,
                "detail": "forge-workcells CLI not found; request JSON written for operator.",
            }

    if not invoke_workcell:
        return {
            "ok": True,
            "epic_id": eid,
            "change_slug": slug,
            "request_path": str(req_path),
            "skipped_run": True,
        }

    out_dir = run_dir / "workcell-out"
    out_dir.mkdir(parents=True, exist_ok=True)
    workcell_name = str(request.get("workcell") or "cursor_cli")
    cmd = wc_argv + [
        "run",
        "--workcell",
        workcell_name,
        "--request",
        str(req_path),
        "--out-dir",
        str(out_dir),
    ]
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(wc_root),
            env=env,
            capture_output=True,
            text=True,
            timeout=3600,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "error": "workcell_timeout",
            "request_path": str(req_path),
            "epic_id": eid,
        }
    except OSError as exc:
        return {
            "ok": False,
            "error": "workcell_failed",
            "detail": str(exc),
            "request_path": str(req_path),
            "workcell_unavailable": True,
        }

    result_path = out_dir / "workcell-result.json"
    if not result_path.is_file():
        alt = out_dir / "result.json"
        if alt.is_file():
            result_path = alt

    result_doc: dict[str, Any] | None = None
    if result_path.is_file():
        try:
            parsed = json.loads(result_path.read_text(encoding="utf-8"))
            if isinstance(parsed, dict):
                result_doc = parsed
                (run_dir / "workcell-result.json").write_text(
                    json.dumps(parsed, indent=2) + "\n",
                    encoding="utf-8",
                )
        except (OSError, json.JSONDecodeError):
            pass

    ok = proc.returncode == 0 and (result_doc is None or bool(result_doc.get("ok", True)))
    return {
        "ok": ok,
        "epic_id": eid,
        "change_slug": slug,
        "request_path": str(req_path),
        "returncode": proc.returncode,
        "stdout_tail": (proc.stdout or "")[-2000:],
        "stderr_tail": (proc.stderr or "")[-2000:],
        "workcell_result": result_doc,
        "error": None if ok else "workcell_failed",
    }
