"""Execute one workspace sync step, with checkpoints, faults, and rollback."""

from __future__ import annotations

import importlib
import json
import os
import shutil
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from lenses.shell_actions import run_allowlisted_action
from lenses.workspace_sync.catalog import load_catalog
from lenses.workspace_sync.gitops import run_git
from lenses.workspace_sync.runs import refresh_progress, save_run, sync_root
from lenses.workspace_sync.scan import scan_workspace_sync


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _tail(text: str, limit: int = 4000) -> str:
    text = text or ""
    return text[-limit:]


def write_checkpoint(
    workspace_root: Path,
    run: dict[str, Any],
    step: dict[str, Any],
    proc: dict[str, Any],
) -> str:
    spec = proc.get("checkpoint") or {}
    if not spec:
        return ""
    cid = f"{run['id']}-{step['id']}"
    dest = sync_root(workspace_root) / "checkpoints" / run["id"] / step["id"]
    dest.mkdir(parents=True, exist_ok=True)
    heads: dict[str, str] = {}
    record_heads = spec.get("record_heads")
    names: list[str] = []
    if record_heads == "all":
        names = [
            p.name
            for p in sorted(workspace_root.iterdir(), key=lambda x: x.name.lower())
            if p.is_dir() and (p / ".git").exists()
        ]
    elif isinstance(record_heads, list):
        names = [str(n) for n in record_heads]
    for name in names:
        repo = workspace_root / name
        if not (repo / ".git").exists():
            continue
        head = run_git(repo, ["rev-parse", "HEAD"], timeout=15)
        heads[name] = str(head.get("stdout") or "").strip()
    copied: dict[str, str] = {}
    for rel in spec.get("copy_files") or []:
        src = workspace_root / str(rel)
        if src.is_file():
            target = dest / Path(str(rel)).name
            shutil.copy2(src, target)
            copied[str(rel)] = str(target)
    payload = {
        "id": cid,
        "step_id": step["id"],
        "heads": heads,
        "copied_files": copied,
        "created_at": _now(),
    }
    run.setdefault("checkpoints", []).append(payload)
    step["checkpoint_id"] = cid
    return cid


def _run_python_module(proc: dict[str, Any], ctx: dict[str, Any]) -> dict[str, Any]:
    runner = proc.get("runner") or {}
    module_name = str(runner.get("module") or "")
    func_name = str(runner.get("function") or "")
    if not module_name.startswith("lenses.workspace_sync."):
        return {"ok": False, "error": "module_not_allowlisted", "stdout": "", "stderr": "", "exit_code": -1}
    module = importlib.import_module(module_name)
    func = getattr(module, func_name, None)
    if not callable(func):
        return {"ok": False, "error": "function_missing", "stdout": "", "stderr": "", "exit_code": -1}
    return func(ctx)


def _run_toolset(workspace_root: Path, proc: dict[str, Any], *, dry_run: bool) -> dict[str, Any]:
    runner = proc.get("runner") or {}
    script = str(runner.get("script") or "")
    args = list(proc.get("dry_run_args") or []) if dry_run else list(runner.get("args") or [])
    argv = ["bash", script, *[str(a) for a in args]]
    return run_allowlisted_action(workspace_root, ".", argv, timeout_sec=int(proc.get("timeout_sec") or 900))


def _run_http_fleet(
    proc: dict[str, Any],
    catalog: dict[str, Any],
    *,
    dry_run: bool,
    workspace_root: Path | None = None,
) -> dict[str, Any]:
    runner = dict(proc.get("runner") or {})
    body = dict(runner.get("body") or {})
    if proc.get("id") == "market-rollout" and catalog.get("market_skip_backup", True):
        body["forge_market_skip_backup"] = "1"
    if dry_run:
        return {
            "ok": True,
            "stdout": json.dumps({"dry_run": True, "path": runner.get("path"), "body": body}),
            "stderr": "",
            "exit_code": 0,
            "error": "",
        }
    from lenses.workspace_sync.steps import ensure_fleet_credentials

    root = workspace_root or Path(str(os.environ.get("LENSES_WORKSPACE_ROOT") or ""))
    if root:
        ensure_fleet_credentials(root)
    base = (os.environ.get("FORGE_FLEET_BASE_URL") or "").rstrip("/")
    token = os.environ.get("FORGE_FLEET_BEARER_TOKEN") or ""
    if not base or not token:
        return {
            "ok": False,
            "error": "auth",
            "stdout": "",
            "stderr": "FORGE_FLEET_BASE_URL / FORGE_FLEET_BEARER_TOKEN missing",
            "exit_code": -1,
        }
    url = base + str(runner.get("path") or "")
    data = json.dumps(body).encode("utf-8")
    timeout = int(proc.get("timeout_sec") or 120)
    last_error = ""
    last_body = ""
    last_code = -1
    for attempt in range(3):
        req = urllib.request.Request(
            url,
            data=data,
            method=str(runner.get("method") or "POST"),
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return {"ok": True, "stdout": raw, "stderr": "", "exit_code": 0, "error": ""}
        except urllib.error.HTTPError as exc:
            last_body = exc.read().decode("utf-8", errors="replace")
            last_error = str(exc)
            last_code = exc.code
            if exc.code not in {502, 503, 504} or attempt == 2:
                return {
                    "ok": False,
                    "error": "deploy_failed",
                    "stdout": last_body,
                    "stderr": last_error,
                    "exit_code": last_code,
                }
        except Exception as exc:  # noqa: BLE001
            last_error = str(exc)
            if attempt == 2:
                return {"ok": False, "error": "deploy_failed", "stdout": "", "stderr": last_error, "exit_code": -1}
        import time

        time.sleep(60)
    return {"ok": False, "error": "deploy_failed", "stdout": last_body, "stderr": last_error, "exit_code": last_code}


def _preconditions_ok(
    workspace_root: Path,
    proc: dict[str, Any],
    scan: dict[str, Any],
) -> str:
    pre = proc.get("preconditions") or {}
    script = pre.get("require_script")
    if script and not (workspace_root / str(script)).is_file():
        return f"missing_script:{script}"
    dirty = {
        r["name"]
        for r in scan.get("repos") or []
        if r.get("ship_dirty", r.get("dirty"))
    }
    blocked = [name for name in (pre.get("require_clean_repos") or []) if name in dirty]
    if blocked:
        return "dirty_precondition:" + ",".join(blocked)
    return ""


def execute_procedure(
    *,
    lenses_repo_root: Path,
    workspace_root: Path,
    catalog: dict[str, Any],
    proc: dict[str, Any],
    run: dict[str, Any],
    dry_run: bool,
) -> dict[str, Any]:
    scan = scan_workspace_sync(workspace_root, park_repos=list(catalog.get("park_repos") or []))
    reason = _preconditions_ok(workspace_root, proc, scan)
    if reason:
        code = "dirty_precondition" if reason.startswith("dirty_precondition") else "precondition"
        return {"ok": False, "error": code, "stdout": "", "stderr": reason, "exit_code": 1}
    ctx = {
        "workspace_root": str(workspace_root),
        "lenses_repo_root": str(lenses_repo_root),
        "park_repos": list(catalog.get("park_repos") or []),
        "private_sites": list(catalog.get("private_sites") or []),
        "dry_run": dry_run,
        "scan": scan,
        "checkpoint": (run.get("checkpoints") or [{}])[-1] if run.get("checkpoints") else {},
        "run": run,
    }
    runner = proc.get("runner") or {}
    rtype = str(runner.get("type") or "")
    if rtype == "python_module":
        return _run_python_module(proc, ctx)
    if rtype == "toolset_script":
        return _run_toolset(workspace_root, proc, dry_run=dry_run)
    if rtype == "http_fleet":
        return _run_http_fleet(proc, catalog, dry_run=dry_run, workspace_root=workspace_root)
    if rtype == "git_action":
        repo = workspace_root / str(runner.get("repo") or "")
        action = str(runner.get("action") or "status")
        mapping = {
            "fetch": ["fetch", "origin"],
            "status": ["status", "-sb"],
            "pull": ["pull", "--ff-only"],
        }
        args = mapping.get(action)
        if not args:
            return {"ok": False, "error": "unknown_git_action", "stdout": "", "stderr": "", "exit_code": -1}
        if dry_run:
            return {"ok": True, "stdout": f"dry-run git {action}", "stderr": "", "exit_code": 0, "error": ""}
        return run_git(repo, args, timeout=int(proc.get("timeout_sec") or 120))
    if rtype == "registry_action":
        return {"ok": False, "error": "registry_action_unused", "stdout": "", "stderr": "", "exit_code": -1}
    return {"ok": False, "error": "unknown_runner", "stdout": "", "stderr": rtype, "exit_code": -1}


def advance_run(
    *,
    lenses_repo_root: Path,
    workspace_root: Path,
    run: dict[str, Any],
    confirm: bool,
    dry_run: bool | None = None,
) -> dict[str, Any]:
    catalog = load_catalog(lenses_repo_root, workspace_root)
    use_dry = run.get("dry_run") if dry_run is None else dry_run
    run["dry_run"] = bool(use_dry)
    step = next((s for s in run.get("steps") or [] if s.get("status") == "pending"), None)
    if step is None:
        run["status"] = "ok"
        refresh_progress(run)
        save_run(workspace_root, run)
        return run
    proc = catalog["procedures"].get(step["id"]) or {}
    if proc.get("confirm_required") and not confirm and not use_dry:
        run["status"] = "waiting_confirm"
        run["current_step"] = step["id"]
        save_run(workspace_root, run)
        return run
    if step.get("blocked") and proc.get("kind") == "deploy" and not use_dry:
        step["status"] = "failed"
        step["log_tail"] = step.get("block_reason") or "blocked"
        run["status"] = "failed"
        run["fault_code"] = "dirty_precondition"
        run["fault_summary"] = step["log_tail"]
        refresh_progress(run)
        save_run(workspace_root, run)
        return run
    step["status"] = "running"
    step["started_at"] = _now()
    run["status"] = "running"
    run["current_step"] = step["id"]
    save_run(workspace_root, run)
    if proc.get("kind") in {"git", "build", "deploy"} and not use_dry:
        write_checkpoint(workspace_root, run, step, proc)
    try:
        result = execute_procedure(
            lenses_repo_root=lenses_repo_root,
            workspace_root=workspace_root,
            catalog=catalog,
            proc=proc,
            run=run,
            dry_run=bool(use_dry),
        )
    except Exception as exc:
        result = {
            "ok": False,
            "exit_code": 1,
            "stdout": "",
            "stderr": f"{type(exc).__name__}: {exc}",
            "error": "step_failed",
        }
    step["finished_at"] = _now()
    step["exit_code"] = result.get("exit_code")
    step["log_tail"] = _tail((result.get("stdout") or "") + "\n" + (result.get("stderr") or ""))
    if result.get("ok"):
        step["status"] = "ok"
        run["fault_code"] = ""
        run["fault_summary"] = ""
        nxt = next((s for s in run.get("steps") or [] if s.get("status") == "pending"), None)
        run["status"] = "ok" if nxt is None else "planned"
    else:
        step["status"] = "failed"
        run["status"] = "failed"
        err = str(result.get("error") or "step_failed")
        run["fault_code"] = err if err in {
            "conflict",
            "dirty_precondition",
            "timeout",
            "auth",
            "deploy_failed",
            "schema_invalid",
        } else ("conflict" if err.startswith("conflict") else "step_failed")
        run["fault_summary"] = _tail(str(result.get("stderr") or result.get("error") or "step failed"), 500)
    refresh_progress(run)
    save_run(workspace_root, run)
    return run


def rollback_run(
    *,
    lenses_repo_root: Path,
    workspace_root: Path,
    run: dict[str, Any],
    confirm: bool,
) -> dict[str, Any]:
    if not confirm:
        run["status"] = "waiting_confirm"
        run["fault_summary"] = "rollback requires confirm"
        save_run(workspace_root, run)
        return run
    catalog = load_catalog(lenses_repo_root, workspace_root)
    run["status"] = "rolling_back"
    save_run(workspace_root, run)
    completed = [
        s
        for s in run.get("steps") or []
        if s.get("status") == "ok" and s.get("kind") in {"git", "build", "deploy"}
    ]
    partial = False
    for step in reversed(completed):
        proc = catalog["procedures"].get(step["id"]) or {}
        rb = (proc.get("rollback") or {}).get("procedure")
        if not rb:
            partial = True
            step["log_tail"] = (step.get("log_tail") or "") + "\nrollback_partial: no reverse procedure"
            continue
        rb_proc = catalog["procedures"].get(rb)
        if not rb_proc:
            partial = True
            continue
        ckpt = next(
            (c for c in reversed(run.get("checkpoints") or []) if c.get("step_id") == step["id"]),
            {},
        )
        ctx_run = dict(run)
        ctx_run["checkpoints"] = [ckpt] if ckpt else []
        result = execute_procedure(
            lenses_repo_root=lenses_repo_root,
            workspace_root=workspace_root,
            catalog=catalog,
            proc=rb_proc,
            run=ctx_run,
            dry_run=bool(run.get("dry_run")),
        )
        if result.get("ok"):
            step["status"] = "rolled_back"
        else:
            partial = True
            step["log_tail"] = _tail(str(result.get("stderr") or result.get("error") or "rollback failed"))
    run["status"] = "rollback_partial" if partial else "rolled_back"
    refresh_progress(run)
    save_run(workspace_root, run)
    return run
