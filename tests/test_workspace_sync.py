"""Workspace Sync catalog, scan classification, planner, and dry-run progress."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from lenses.workspace_sync.catalog import load_catalog, public_catalog, validate_catalog
from lenses.workspace_sync.executor import advance_run, rollback_run
from lenses.workspace_sync.planner import build_plan
from lenses.workspace_sync.runs import create_run, public_run
from lenses.workspace_sync.scan import classify_porcelain_line, scan_workspace_sync
from lenses.workspace_sync.yaml_io import YamlError


def _git(repo: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True)


def _init_repo(path: Path) -> None:
    path.mkdir(parents=True)
    _git(path, "init")
    _git(path, "config", "user.email", "sync@example.test")
    _git(path, "config", "user.name", "Sync Test")
    (path / "README.md").write_text("ok\n", encoding="utf-8")
    _git(path, "add", "README.md")
    _git(path, "commit", "-m", "init")


def test_classify_secret_generated_and_source() -> None:
    assert classify_porcelain_line("?? scripts/.local-fleet-bearer.env") == "secret"
    assert classify_porcelain_line(" M website/index.html") == "generated"
    assert classify_porcelain_line(" M src/app.py") == "source"
    assert classify_porcelain_line(" M generator/__pycache__/x.pyc") == "noise"


def test_catalog_loads_and_public_view_hides_nothing_secret(tmp_path: Path) -> None:
    catalog = load_catalog(tmp_path, tmp_path)
    public = public_catalog(catalog)
    assert public["ok"] is True
    assert any(c["id"] == "workspace-cleanup" for c in public["campaigns"])
    blob = json.dumps(public)
    assert "FORGE_FLEET_BEARER_TOKEN" not in blob


def test_mutating_procedure_requires_rollback(tmp_path: Path) -> None:
    catalog = load_catalog(tmp_path, tmp_path)
    schema = catalog["schema_doc"]
    broken = {
        "procedures": {
            "deploy-x": {
                "id": "deploy-x",
                "title": "x",
                "kind": "deploy",
                "summary": "x",
                "runner": {"type": "toolset_script", "script": "deploy-websites.sh"},
            }
        },
        "campaigns": {"c": {"id": "c", "steps": ["deploy-x"]}},
    }
    try:
        validate_catalog(schema, broken)
        raise AssertionError("expected YamlError")
    except YamlError as exc:
        assert "rollback" in str(exc)


def test_scan_and_plan_block_deploy_when_site_dirty(tmp_path: Path) -> None:
    site = tmp_path / "forgesdlc"
    _init_repo(site)
    (site / "README.md").write_text("dirty\n", encoding="utf-8")
    _init_repo(tmp_path / "blueprints-website")
    scan = scan_workspace_sync(tmp_path)
    assert scan["summary"]["dirty_count"] >= 1
    catalog = load_catalog(tmp_path, tmp_path)
    plan = build_plan(catalog, scan)
    deploy = next(s for s in plan["steps"] if s["id"] == "deploy-public-sites")
    assert deploy["blocked"] is True
    assert "forgesdlc" in deploy["block_reason"]


def test_dry_run_progress_and_rollback(tmp_path: Path) -> None:
    repo = tmp_path / "demo"
    _init_repo(repo)
    catalog = load_catalog(tmp_path, tmp_path)
    scan = scan_workspace_sync(tmp_path)
    plan = build_plan(catalog, scan)
    run = create_run(tmp_path, plan, dry_run=True)
    assert (tmp_path / ".lenses-local" / "workspace-sync" / "runs" / f"{run['id']}.yaml").is_file()
    run = advance_run(
        lenses_repo_root=tmp_path,
        workspace_root=tmp_path,
        run=run,
        confirm=True,
        dry_run=True,
    )
    view = public_run(run, tmp_path)
    assert view["percent"] > 0
    assert view["steps"][0]["status"] == "ok"
    # Advance a mutating dry-run step so rollback has something to walk.
    while True:
        pending = next((s for s in run["steps"] if s["status"] == "pending"), None)
        if pending is None or pending["id"] == "fetch-all":
            break
        run = advance_run(
            lenses_repo_root=tmp_path,
            workspace_root=tmp_path,
            run=run,
            confirm=True,
            dry_run=True,
        )
    run = advance_run(
        lenses_repo_root=tmp_path,
        workspace_root=tmp_path,
        run=run,
        confirm=True,
        dry_run=True,
    )
    rolled = rollback_run(
        lenses_repo_root=tmp_path,
        workspace_root=tmp_path,
        run=run,
        confirm=True,
    )
    assert rolled["status"] in {"rolled_back", "rollback_partial"}
