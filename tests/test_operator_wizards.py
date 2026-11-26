"""Wizards for GitHub, Open WebUI browsers, and the system agent."""

from __future__ import annotations

import stat
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy" / "user-gateway"))

import operator_wizards as wiz


def _dispatch(tmp_path: Path, **overrides):
    args = {
        "method": "GET",
        "path": "/wizards",
        "query": "",
        "actor_email": "info@autowww.org",
        "actor_github": "",
        "is_admin": True,
        "fields": {},
        "state_dir": tmp_path,
        "app_origin": "https://lenses.forgedc.net",
        "verify_login": lambda login: (login, ""),
        "fetch_events": lambda login: ([], ""),
    }
    args.update(overrides)
    return wiz.dispatch(**args)


def test_members_cannot_open_wizards(tmp_path: Path) -> None:
    result = _dispatch(tmp_path, is_admin=False)
    assert result.status == 403
    assert "Admins only" in result.body


def test_index_lists_three_wizards(tmp_path: Path) -> None:
    result = _dispatch(tmp_path, actor_github="autowww")
    assert result.status == 200
    assert "/wizards/github" in result.body
    assert "/wizards/openwebui" in result.body
    assert "/wizards/agent" in result.body
    assert "forge@autowww.org" in result.body
    assert "autowww" in result.body


def test_openwebui_marks_chrome_and_edge(tmp_path: Path) -> None:
    result = _dispatch(
        tmp_path,
        method="POST",
        path="/wizards/openwebui",
        fields={"chrome": "ready", "edge": "ready"},
    )
    assert result.status == 302
    assert result.location.endswith("/wizards/openwebui?saved=1")
    agent = wiz.load_agent(tmp_path)
    assert agent["browsers"] == {"chrome": "ready", "edge": "ready"}


def test_agent_password_is_stored_and_not_rendered(tmp_path: Path) -> None:
    secret = "test-secret-value"
    result = _dispatch(
        tmp_path,
        method="POST",
        path="/wizards/agent",
        fields={"email": "forge@autowww.org", "github_login": "forge-agent", "password": secret},
    )
    assert result.status == 302
    page = _dispatch(tmp_path, path="/wizards/agent")
    assert secret not in page.body
    assert "password is stored" in page.body.lower() or "A password is stored" in page.body
    path = wiz._secret_path(tmp_path, "forge@autowww.org")
    assert path.read_text(encoding="utf-8") == secret
    assert stat.S_IMODE(path.stat().st_mode) == 0o600


def test_grant_requires_a_confirmed_github_login(tmp_path: Path) -> None:
    denied = _dispatch(tmp_path, method="POST", path="/wizards/agent/grant")
    assert "username" in denied.location
    wiz.save_agent(tmp_path, {**wiz.default_agent(), "github_login": "forge-agent"})
    result = _dispatch(
        tmp_path,
        method="POST",
        path="/wizards/agent/grant",
        verify_login=lambda login: ("", "GitHub has no profile with that username."),
    )
    assert "no profile" in urllib.parse.unquote(result.location)
    assert wiz.load_agent(tmp_path)["github_permission"] == ""
    ok = _dispatch(tmp_path, method="POST", path="/wizards/agent/grant")
    assert ok.location.endswith("?saved=1")
    assert wiz.load_agent(tmp_path)["github_permission"] == "granted"


def test_changes_include_commits_by_the_agent_email(tmp_path: Path) -> None:
    wiz.save_agent(tmp_path, {**wiz.default_agent(), "github_login": "forge-agent"})
    events = [
        {
            "type": "PushEvent",
            "created_at": "2026-11-17T08:00:00Z",
            "repo": {"name": "autowww/forge-lenses"},
            "actor": {"login": "someone-else"},
            "payload": {
                "commits": [
                    {
                        "message": "Agent edit\nsecond line",
                        "url": "https://api.github.com/repos/autowww/forge-lenses/commits/abc",
                        "author": {"email": "forge@autowww.org"},
                    }
                ]
            },
        }
    ]
    result = _dispatch(
        tmp_path,
        path="/wizards/agent/changes",
        fetch_events=lambda login: (events, ""),
    )
    assert "Agent edit" in result.body
    assert "second line" not in result.body
    assert "autowww/forge-lenses" in result.body
