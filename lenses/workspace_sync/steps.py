"""Named python_module steps referenced by workspace sync YAML."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path
from typing import Any

from lenses.toolset_actions import run_toolset_script
from lenses.workspace_sync.gitops import classified_stage_paths, default_branch, run_git
from lenses.workspace_sync.scan import scan_workspace_sync


def _ok(stdout: str = "", **extra: Any) -> dict[str, Any]:
    return {"ok": True, "stdout": stdout, "stderr": "", "exit_code": 0, "error": "", **extra}


def _fail(error: str, stdout: str = "", stderr: str = "") -> dict[str, Any]:
    return {
        "ok": False,
        "stdout": stdout,
        "stderr": stderr,
        "exit_code": 1,
        "error": error,
    }


def _git_children(workspace_root: Path, park: set[str]) -> list[Path]:
    out: list[Path] = []
    for child in sorted(workspace_root.iterdir(), key=lambda p: p.name.lower()):
        if not child.is_dir() or child.name.startswith(".") or child.name in park:
            continue
        if (child / ".git").exists():
            out.append(child)
    return out


def scan_workspace_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = scan_workspace_sync(
        Path(ctx["workspace_root"]),
        fetch=False,
        park_repos=list(ctx.get("park_repos") or []),
    )
    ctx["scan"] = scan
    return _ok(json.dumps(scan.get("summary") or {}, indent=2))


def fetch_all_step(ctx: dict[str, Any]) -> dict[str, Any]:
    root = Path(ctx["workspace_root"])
    park = set(ctx.get("park_repos") or [])
    lines = []
    if ctx.get("dry_run"):
        names = [p.name for p in _git_children(root, park)]
        return _ok("dry-run fetch: " + ", ".join(names))
    for repo in _git_children(root, park):
        result = run_git(repo, ["fetch", "origin"], timeout=120)
        lines.append(f"{repo.name}: {'ok' if result['ok'] else result['error']}")
        if not result["ok"] and "origin" in (result.get("stderr") or ""):
            continue
        if not result["ok"]:
            return _fail(f"fetch_failed:{repo.name}", "\n".join(lines), result.get("stderr") or "")
    return _ok("\n".join(lines))


def pull_behind_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = ctx.get("scan") or scan_workspace_sync(Path(ctx["workspace_root"]))
    lines = []
    for repo in scan.get("repos") or []:
        if repo.get("parked") or not (repo.get("behind") or 0):
            continue
        if repo.get("dirty") or repo.get("ship_dirty"):
            lines.append(f"skip {repo['name']}: dirty, pull after commit")
            continue
        path = Path(repo["path"])
        if ctx.get("dry_run"):
            lines.append(f"dry-run pull {repo['name']} behind {repo.get('behind')}")
            continue
        result = run_git(path, ["pull", "--rebase", "--autostash"], timeout=180)
        if not result["ok"]:
            run_git(path, ["rebase", "--abort"])
            lines.append(f"skip {repo['name']}: rebase conflict")
            continue
        lines.append(f"pulled {repo['name']}")
    return _ok("\n".join(lines) or "no behind repos")


def review_classified_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = ctx.get("scan") or scan_workspace_sync(Path(ctx["workspace_root"]))
    rows = []
    for repo in scan.get("repos") or []:
        if not repo.get("dirty"):
            continue
        buckets = repo.get("buckets") or {}
        rows.append(
            f"{repo['name']}: source={buckets.get('source', {}).get('count', 0)} "
            f"secret={repo.get('secret_count', 0)} generated={buckets.get('generated', {}).get('count', 0)}"
        )
    return _ok("\n".join(rows) or "no dirty repos")


def commit_classified_step(ctx: dict[str, Any]) -> dict[str, Any]:
    root = Path(ctx["workspace_root"])
    park = set(ctx.get("park_repos") or [])
    lines = []
    for repo in _git_children(root, park):
        paths = classified_stage_paths(repo)
        if not paths:
            continue
        if ctx.get("dry_run"):
            lines.append(f"dry-run commit {repo.name}: {len(paths)} paths")
            continue
        add = run_git(repo, ["add", "--", *paths])
        if not add["ok"]:
            return _fail(f"add_failed:{repo.name}", "\n".join(lines), add.get("stderr") or add.get("stdout") or "")
        staged = run_git(repo, ["diff", "--cached", "--quiet"])
        if staged.get("ok"):
            lines.append(f"skip {repo.name}: nothing staged")
            continue
        msg = f"chore(sync): classified workspace sync for {repo.name}"
        commit = run_git(repo, ["commit", "-m", msg])
        if not commit["ok"]:
            detail = (commit.get("stderr") or "") + "\n" + (commit.get("stdout") or "")
            return _fail(f"commit_failed:{repo.name}", "\n".join(lines), detail.strip())
        lines.append(f"committed {repo.name}")
    return _ok("\n".join(lines) or "nothing to commit")


def push_ahead_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = scan_workspace_sync(Path(ctx["workspace_root"]), park_repos=list(ctx.get("park_repos") or []))
    lines = []
    for repo in scan.get("repos") or []:
        if repo.get("parked") or not (repo.get("ahead") or 0):
            continue
        if repo.get("behind"):
            lines.append(f"skip {repo['name']}: still behind upstream")
            continue
        if not repo.get("upstream"):
            lines.append(f"skip {repo['name']}: no upstream")
            continue
        if ctx.get("dry_run"):
            lines.append(f"dry-run push {repo['name']} ahead {repo.get('ahead')}")
            continue
        result = run_git(Path(repo["path"]), ["push", "origin", "HEAD"], timeout=180)
        if not result["ok"]:
            return _fail(f"push_failed:{repo['name']}", "\n".join(lines), result.get("stderr") or "")
        lines.append(f"pushed {repo['name']}")
    return _ok("\n".join(lines) or "nothing to push")


def merge_clean_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = scan_workspace_sync(Path(ctx["workspace_root"]), park_repos=list(ctx.get("park_repos") or []))
    lines = []
    for repo in scan.get("repos") or []:
        if repo.get("parked"):
            continue
        path = Path(repo["path"])
        branch = str(repo.get("branch") or "")
        default = default_branch(path)
        if not branch or branch == default:
            continue
        if repo.get("dirty") or repo.get("ship_dirty"):
            lines.append(f"skip {repo['name']}: dirty")
            continue
        if ctx.get("dry_run"):
            lines.append(f"dry-run merge {repo['name']} {branch} -> {default}")
            continue
        checkout = run_git(path, ["checkout", default], timeout=60)
        if not checkout["ok"]:
            lines.append(f"skip {repo['name']}: checkout failed")
            continue
        merge = run_git(path, ["merge", "--no-ff", "--no-edit", branch], timeout=60)
        if not merge["ok"]:
            run_git(path, ["merge", "--abort"])
            lines.append(f"skip {repo['name']}: merge conflict")
            continue
        lines.append(f"merged {repo['name']}")
    return _ok("\n".join(lines) or "no feature branches to merge")


def deploy_private_sites_step(ctx: dict[str, Any]) -> dict[str, Any]:
    root = Path(ctx["workspace_root"])
    sites = [s for s in (ctx.get("private_sites") or []) if (root / s).is_dir()]
    lines = []
    for site in sites:
        if ctx.get("dry_run"):
            lines.append(f"dry-run deploy {site}")
            continue
        from lenses.shell_actions import run_allowlisted_action

        ran = run_allowlisted_action(
            root,
            ".",
            ["bash", "deploy-websites.sh", "--only", site],
            timeout_sec=900,
        )
        if not ran.get("ok"):
            return _fail(f"deploy_failed:{site}", ran.get("stdout") or "", ran.get("stderr") or "")
        lines.append(f"deployed {site}")
    return _ok("\n".join(lines) or "no private sites")


def ensure_fleet_credentials(workspace_root: Path) -> None:
    if os.environ.get("FORGE_FLEET_BASE_URL") and os.environ.get("FORGE_FLEET_BEARER_TOKEN"):
        return
    secrets = workspace_root / "forge-certificators" / "example-banks" / "forge-certificator-secrets.env"
    if not secrets.is_file():
        return
    for line in secrets.read_text(encoding="utf-8").splitlines():
        raw = line.strip()
        if not raw or raw.startswith("#") or "=" not in raw:
            continue
        key, value = raw.split("=", 1)
        key = key.strip()
        if key in {"FORGE_FLEET_BASE_URL", "FORGE_FLEET_BEARER_TOKEN"} and not os.environ.get(key):
            os.environ[key] = value.strip().strip('"').strip("'")


def fleet_upgrade_step(ctx: dict[str, Any]) -> dict[str, Any]:
    root = Path(ctx["workspace_root"])
    fleet = root / "forge-fleet"
    if not fleet.is_dir():
        return _fail("forge_fleet_missing")
    if ctx.get("dry_run"):
        return _ok("dry-run fleet upgrade --remote-upgrade --publish-apt-cdn --no-install")
    ensure_fleet_credentials(root)
    from lenses.shell_actions import run_allowlisted_action

    return run_allowlisted_action(
        fleet,
        ".",
        ["./scripts/update-fleet.sh", "--remote-upgrade", "--publish-apt-cdn", "--no-install"],
        timeout_sec=900,
    )


def verify_sync_step(ctx: dict[str, Any]) -> dict[str, Any]:
    scan = scan_workspace_sync(Path(ctx["workspace_root"]), park_repos=list(ctx.get("park_repos") or []))
    summary = scan.get("summary") or {}
    return _ok(json.dumps(summary, indent=2))


def noop_rollback_step(ctx: dict[str, Any]) -> dict[str, Any]:
    return _ok("nothing to restore")


def restore_checkpoint_heads_step(ctx: dict[str, Any]) -> dict[str, Any]:
    checkpoint = ctx.get("checkpoint") or {}
    heads = checkpoint.get("heads") or {}
    lines = []
    for name, sha in heads.items():
        repo = Path(ctx["workspace_root"]) / str(name)
        if not (repo / ".git").exists() or not sha:
            continue
        if ctx.get("dry_run"):
            lines.append(f"dry-run restore {name} -> {sha[:12]}")
            continue
        pushed = run_git(repo, ["rev-parse", "@{upstream}"])
        current = run_git(repo, ["rev-parse", "HEAD"])
        if pushed.get("ok") and current.get("stdout") == pushed.get("stdout"):
            lines.append(f"skip {name}: already pushed; use revert")
            continue
        # Named restore: move HEAD back only when the campaign commit is unpushed.
        result = run_git(repo, ["reset", "--keep", str(sha)])
        if not result["ok"]:
            return _fail(f"restore_failed:{name}", stderr=result.get("stderr") or "")
        lines.append(f"restored {name}")
    return _ok("\n".join(lines) or "no heads to restore")


def revert_pushed_commits_step(ctx: dict[str, Any]) -> dict[str, Any]:
    checkpoint = ctx.get("checkpoint") or {}
    heads = checkpoint.get("heads") or {}
    lines = []
    for name, sha in heads.items():
        repo = Path(ctx["workspace_root"]) / str(name)
        if not (repo / ".git").exists() or not sha:
            continue
        current = run_git(repo, ["rev-parse", "HEAD"])
        if current.get("stdout") == sha:
            continue
        if ctx.get("dry_run"):
            lines.append(f"dry-run revert {name} to {sha[:12]}")
            continue
        result = run_git(repo, ["revert", "--no-edit", f"{sha}..HEAD"])
        if not result["ok"]:
            run_git(repo, ["revert", "--abort"])
            return _fail(f"revert_failed:{name}", stderr=result.get("stderr") or "")
        lines.append(f"reverted {name}")
    return _ok("\n".join(lines) or "nothing to revert")


def redeploy_recorded_heads_step(ctx: dict[str, Any]) -> dict[str, Any]:
    root = Path(ctx["workspace_root"])
    checkpoint = ctx.get("checkpoint") or {}
    copied = checkpoint.get("copied_files") or {}
    record = copied.get("publish-record.json")
    if record and Path(record).is_file() and not ctx.get("dry_run"):
        shutil.copy2(record, root / "publish-record.json")
    if ctx.get("dry_run"):
        return _ok("dry-run redeploy from recorded publish-record")
    return run_toolset_script(root, "deploy-websites.sh", timeout_sec=900)


def fleet_env_present() -> bool:
    return bool(os.environ.get("FORGE_FLEET_BASE_URL") and os.environ.get("FORGE_FLEET_BEARER_TOKEN"))
