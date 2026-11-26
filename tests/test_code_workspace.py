"""Unit tests for tenant Code workspace wizard helpers."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy" / "user-gateway"))

import code_workspace as cw


def test_docker_exec_git_runs_as_workspace_owner() -> None:
    cmd = cw.docker_exec_git_cmd(
        "lenses-u-abc",
        ["clone", "https://github.com/autowww/forge-lenses.git", "forge-lenses"],
        "/workspace/Code",
        user="1000:1000",
        token="secret",
    )
    assert cmd[:4] == ["docker", "exec", "-u", "1000:1000"]
    assert "/workspace/Code" in cmd
    header = cmd[cmd.index("-c") + 1]
    assert header.startswith("http.extraHeader=Authorization: Basic ")
    assert "secret" not in header
    assert cmd[-3:] == ["clone", "https://github.com/autowww/forge-lenses.git", "forge-lenses"]


def test_parse_repo_pick() -> None:
    url, owner, repo = cw.parse_repo_pick("autowww/forge-lenses")
    assert url.endswith("forge-lenses.git")
    assert owner == "autowww"
    assert repo == "forge-lenses"
    bad, _, _ = cw.parse_repo_pick("autowww/foo/bar")
    assert not bad


def test_parse_github_clone_url() -> None:
    url, owner, repo = cw.parse_github_clone_url("https://github.com/autowww/forge-lenses.git")
    assert url == "https://github.com/autowww/forge-lenses.git"
    assert owner == "autowww"
    assert repo == "forge-lenses"
    bad, _, _ = cw.parse_github_clone_url("git@github.com:autowww/x.git")
    assert not bad


def test_repo_slug_jail() -> None:
    assert cw.validate_repo_slug("forge-lenses") == "forge-lenses"
    assert cw.validate_repo_slug("..") == ""
    assert cw.validate_repo_slug("a/b") == ""


def test_branch_validation() -> None:
    assert cw.validate_branch_name("main") == "main"
    assert cw.validate_branch_name("feature/foo") == "feature/foo"
    assert cw.validate_branch_name("bad..name") == ""


def test_clone_argv() -> None:
    argv, workdir = cw.argv_clone("https://github.com/autowww/forge-lenses", "")
    assert argv is not None
    assert argv[0] == "clone"
    assert workdir == cw.CODE_CONTAINER_ROOT
    assert argv[-1] == "forge-lenses"


def test_commit_argv_requires_message() -> None:
    argv, err = cw.argv_commit("forge-lenses", "")
    assert argv is None
    assert err


def test_publish_code_repos_links_clones_into_the_workspace_root(tmp_path: Path) -> None:
    repo = tmp_path / "Code" / "forge-lenses"
    (repo / ".git").mkdir(parents=True)
    linked = cw.publish_code_repos(tmp_path)
    assert linked == 1
    link = tmp_path / "forge-lenses"
    assert link.is_symlink()
    assert link.resolve() == repo.resolve()
    assert "directory = *" in (tmp_path / ".gitconfig").read_text(encoding="utf-8")
    registry = json.loads((tmp_path / "lenses-workspace-registry.json").read_text(encoding="utf-8"))
    assert "Code" in registry["ignore_paths"]
    assert cw.publish_code_repos(tmp_path) == 0


def test_scan_repos(tmp_path: Path) -> None:
    code = tmp_path / "Code"
    code.mkdir()
    good = code / "forge-lenses"
    good.mkdir()
    (good / ".git").mkdir()
    (code / "not-git").mkdir()
    assert cw.scan_repos(code) == ["forge-lenses"]


def test_parse_status_branch() -> None:
    out = "## main...origin/main\n M README.md\n"
    branch, n = cw.parse_status_branch(out)
    assert branch == "main"
    assert n == 1


def test_accessible_catalog_includes_collaborators() -> None:
    assert "collaborator" in cw.ACCESSIBLE_REPOS_URL
    assert "organization_member" in cw.ACCESSIBLE_REPOS_URL


def test_github_link_next() -> None:
    header = (
        '<https://api.github.com/user/repos?page=2>; rel="next", '
        '<https://api.github.com/user/repos?page=5>; rel="last"'
    )
    assert cw.github_link_next(header).endswith("page=2")
    assert cw.github_link_next('<http://evil.example/x>; rel="next"') == ""


def test_split_repo_picks_dedupes_and_caps() -> None:
    picks, skipped = cw.split_repo_picks("a/b\na/b\nc/d", limit=1)
    assert picks == ["a/b"]
    assert skipped == 1


def test_dispatch_clone_runs_git_clone(tmp_path: Path) -> None:
    calls: list[tuple[list[str], str]] = []

    def exec_git(argv: list[str], workdir: str) -> tuple[int, str, str]:
        calls.append((argv, workdir))
        return 0, "", ""

    result = cw.dispatch_code(
        method="POST",
        path="/wizards/code/clone",
        query="",
        fields={"pick": "autowww/forge-lenses"},
        state_dir=tmp_path,
        app_origin="https://lenses.forgedc.net",
        actor_email="info@autowww.org",
        actor_github="forge-aw3",
        exec_git=exec_git,
        exec_git_with_token=exec_git,
    )
    assert calls and calls[0][0][:1] == ["clone"]
    assert calls[0][0][-1] == "forge-lenses"
    assert calls[0][1] == "/workspace/Code"
    assert result is not None
    assert result.location.startswith("https://lenses.forgedc.net/wizards/code/forge-lenses")


def test_dispatch_clone_many_returns_before_git_finishes(tmp_path: Path) -> None:
    calls: list[str] = []

    def exec_git(argv: list[str], workdir: str) -> tuple[int, str, str]:
        calls.append(argv[-1])
        return 0, "", ""

    result = cw.dispatch_code(
        method="POST",
        path="/wizards/code/clone",
        query="",
        fields={"pick": "autowww/forge-lenses\nautowww/blueprints"},
        state_dir=tmp_path,
        app_origin="https://lenses.forgedc.net",
        actor_email="many@example.com",
        actor_github="forge-aw3",
        exec_git=exec_git,
        exec_git_with_token=exec_git,
    )
    assert result is not None
    assert result.location.startswith("https://lenses.forgedc.net/wizards/code/adding")
    for _ in range(100):
        snap = cw.clone_job_snapshot("many@example.com")
        if snap and not snap["running"]:
            break
        time.sleep(0.02)
    assert calls == ["forge-lenses", "blueprints"]
    page = cw.dispatch_code(
        method="GET",
        path="/wizards/code/adding",
        query="",
        fields={},
        state_dir=tmp_path,
        app_origin="https://lenses.forgedc.net",
        actor_email="many@example.com",
        actor_github="forge-aw3",
        exec_git=exec_git,
        exec_git_with_token=exec_git,
    )
    assert page is not None
    assert "Add finished" in page.body
    assert "forge-lenses" in page.body


def test_code_page_without_token_asks_for_the_account() -> None:
    body = cw.render_code_index(
        [],
        "",
        token_set=False,
        gh_choices=[],
        actor_github="",
        gh_error="",
    )
    assert "Show my repositories" in body
    assert "No GitHub repositories to list" not in body


def test_code_page_lists_accessible_repos_for_the_account() -> None:
    account = cw.GithubAccount(login="octocat", name="Mona", avatar_url="")
    choice = cw.GithubRepoChoice(
        full_name="autowww/forge-lenses",
        name="forge-lenses",
        private=True,
        description="Control plane",
        updated_at="2026-11-20T07:34:42Z",
    )
    body = cw.render_code_index(
        [],
        "",
        token_set=True,
        gh_choices=[choice],
        actor_github="",
        gh_error="",
        account=account,
    )
    assert "octocat" in body
    assert "autowww/forge-lenses" in body
    assert 'id="repo-q"' in body
    assert 'id="repo-select-all"' in body
    assert "Deselect all" in body
    assert "Add selected to Code" in body
    assert "Private" in body
    assert "2026-11-20" in body