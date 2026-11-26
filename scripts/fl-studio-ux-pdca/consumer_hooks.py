"""Forge Lenses consumer hooks for Studio UX PDCA / ux_improver_worker."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent

DEFAULT_ORIGIN = "http://127.0.0.1:8080"


def _run(cmd: list[str], *, cwd: Path | None = None, env: dict[str, str] | None = None) -> tuple[int, str]:
    proc = subprocess.run(
        cmd,
        cwd=cwd or REPO_ROOT,
        env={**os.environ, **(env or {})},
        capture_output=True,
        text=True,
    )
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def _origin() -> str:
    base = os.environ.get("FL_STUDIO_BASE_URL") or os.environ.get("FM_STUDIO_BASE_URL") or DEFAULT_ORIGIN
    return base.rstrip("/")


def _studio_health_ok(origin: str | None = None) -> bool:
    import urllib.error
    import urllib.request

    url = f"{(origin or _origin()).rstrip('/')}/api/workspace-state"
    try:
        with urllib.request.urlopen(url, timeout=5) as resp:
            return resp.status == 200
    except (urllib.error.URLError, OSError):
        return False


def bootstrap_fixtures(payload: dict[str, Any]) -> dict[str, Any]:
    return {"ok": True, "output": "forge-lenses uses live workspace — no fixtures"}


def wiki_context(payload: dict[str, Any]) -> dict[str, Any]:
    cycle_dir = Path(payload["cycle_dir"])
    page_json_path = cycle_dir / "page.json"
    page: dict[str, Any] = {}
    if page_json_path.is_file():
        page = json.loads(page_json_path.read_text(encoding="utf-8"))
    title = page.get("title") or page.get("slug") or "page"
    purpose = page.get("purpose") or ""
    slug = page.get("slug") or ""
    out = cycle_dir / "wiki-context.md"
    out.write_text(
        "\n".join(
            [
                f"# Forge Lenses Studio — {title}",
                "",
                f"**Slug:** `{slug}`",
                "",
                "## Intended job",
                "",
                purpose or "_See forge-lenses/docs/handbook-public/ and blueprints Lenses guides._",
                "",
                "## Wiki / dual-wiki axis",
                "",
                "Forge Lenses serves methodology handbooks and workspace evidence.",
                "For wiki/graph pages, prefer dual-wiki uplift (cross-links, IA, human outcome copy).",
                "",
            ]
        ),
        encoding="utf-8",
    )
    return {"ok": True, "path": str(out)}


def persist_cycle_bundle(payload: dict[str, Any]) -> dict[str, Any]:
    return {"ok": True, "phase": payload.get("phase", "unknown")}


def write_cursor_plan(payload: dict[str, Any]) -> dict[str, Any]:
    cycle_dir = Path(payload["cycle_dir"])
    repo = Path(payload.get("repo_root", REPO_ROOT))
    slug = payload["page_slug"]
    plan_dir = repo / ".cursor/plans/studio-ux-pdca"
    plan_dir.mkdir(parents=True, exist_ok=True)
    src = cycle_dir / "pdca-prompt.md"
    dst = plan_dir / f"{slug}.plan.md"
    if src.exists():
        dst.write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
    return {"ok": True, "plan_path": str(dst)}


def build_and_restart(payload: dict[str, Any]) -> dict[str, Any]:
    repo = Path(payload.get("repo_root", REPO_ROOT))
    origin = _origin()
    skip_restart = os.environ.get("FL_STUDIO_UX_SKIP_RESTART") == "1" or os.environ.get(
        "FM_STUDIO_UX_SKIP_RESTART"
    ) == "1"
    ui = repo / "lenses-enterprise"
    if (ui / "package.json").exists():
        code, out = _run(["npm", "run", "build"], cwd=ui)
        if code != 0:
            return {"ok": False, "output": out}

    if skip_restart and _studio_health_ok(origin):
        return {"ok": True, "studio_healthy": True}

    restart = repo / "scripts/restart-lenses.sh"
    if restart.is_file() and not skip_restart:
        _run(["bash", str(restart)], cwd=repo)
    elif not _studio_health_ok(origin):
        subprocess.Popen(
            [sys.executable, "-m", "lenses", "--host", "127.0.0.1", "--port", "8080"],
            cwd=repo,
            env={**os.environ, "PYTHONPATH": str(repo)},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        for _ in range(45):
            if _studio_health_ok(origin):
                break
            time.sleep(1)

    return {"ok": True, "studio_healthy": _studio_health_ok(origin)}


def run_gates(payload: dict[str, Any]) -> dict[str, Any]:
    slug = payload.get("page_slug", "")
    requires_dw = payload.get("requires_dual_wiki_gate", False)
    gates = SCRIPT_DIR / "gates.sh"
    env = os.environ.copy()
    env["FL_STUDIO_UX_PAGE_SLUG"] = slug
    env["FL_STUDIO_UX_REQUIRES_DUAL_WIKI"] = "1" if requires_dw else "0"
    if not _studio_health_ok():
        build_and_restart({"repo_root": str(payload.get("repo_root", REPO_ROOT))})
    code, out = _run(["bash", str(gates)], env=env)
    pytest_ok = "pytest: OK" in out or "pytest: SKIP" in out
    playwright_ok = "playwright: OK" in out or "playwright: SKIP" in out
    dual_wiki_ok = True
    if requires_dw:
        dual_wiki_ok = "dual-wiki: OK" in out or "dual-wiki: SKIP" in out
    else:
        dual_wiki_ok = "dual-wiki: N/A" in out or "dual-wiki: OK" in out or "dual-wiki: SKIP" in out
    return {
        "ok": code == 0,
        "pytest_ok": pytest_ok,
        "playwright_ok": playwright_ok,
        "dual_wiki_ok": dual_wiki_ok,
        "output": out[-4000:],
    }


def advance_page_queue(payload: dict[str, Any]) -> dict[str, Any]:
    campaign_dir = Path(payload["campaign_dir"])
    summary_path = campaign_dir / "campaign-summary.json"
    data = json.loads(summary_path.read_text(encoding="utf-8")) if summary_path.exists() else {}
    slug = payload["page_slug"]
    data["current_page_slug"] = slug
    data["current_iteration"] = payload.get("iteration", 1)
    data["last_gates_passed"] = bool(payload.get("gates_passed"))
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    if payload.get("gates_passed") and slug not in data.get("pages_done", []):
        data.setdefault("pages_done", []).append(slug)
    summary_path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return {"ok": True, "gates_passed": payload.get("gates_passed")}


def init_campaign(payload: dict[str, Any]) -> dict[str, Any]:
    return {"ok": True, "consumer_id": payload.get("consumer_id")}


HOOKS = {
    "bootstrap_fixtures": bootstrap_fixtures,
    "wiki_context": wiki_context,
    "persist_cycle_bundle": persist_cycle_bundle,
    "write_cursor_plan": write_cursor_plan,
    "build_and_restart": build_and_restart,
    "run_gates": run_gates,
    "advance_page_queue": advance_page_queue,
    "init_campaign": init_campaign,
    "studio_ux_capture_page": lambda p: {"ok": True, "delegated": "ks_capture"},
    "studio_ux_assess_gpt": lambda p: {"ok": True, "delegated": "ks_assess"},
    "studio_ux_run_cursor": lambda p: {"ok": True, "delegated": "ks_cursor"},
    "studio_ux_score_page": lambda p: {"ok": True, "delegated": "ks_score"},
    "studio_ux_notify_matrix": lambda p: {"ok": True, "delegated": "ks_notify"},
}


def run_hook(name: str, payload: dict[str, Any]) -> dict[str, Any]:
    fn = HOOKS.get(name)
    if fn is None:
        return {"ok": False, "error": f"unknown hook: {name}"}
    return fn(payload)


if __name__ == "__main__":
    print(json.dumps(run_hook(sys.argv[1], json.loads(sys.argv[2]))))
