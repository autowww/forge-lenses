"""Role guard: what one caller may do in one repository."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace
from lenses.requirements.access import (
    ANONYMOUS,
    REASON_CLIENT,
    REASON_READ_ONLY,
    REASON_SIGN_IN,
    RepoAccess,
    open_access,
    resolve_access,
)

_POLICY = {
    "version": 1,
    "policy_enabled": True,
    "bootstrap_completed": True,
    "super_admins": ["root"],
    "projects": {
        "alpha": {
            "members": {
                "vera": {"role": "viewer"},
                "mel": {"role": "member"},
            }
        },
        "beta": {"members": {"vera": {"role": "viewer"}}},
    },
}

_LOOPBACK = "127.0.0.1"
_FACILITATOR = "local-dev@lenses.loopback"


@pytest.fixture()
def ws(tmp_path: Path) -> Path:
    return build_workspace(tmp_path / "ws")


@pytest.fixture(autouse=True)
def _no_allow_actions(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LENSES_ALLOW_ACTIONS", raising=False)


def _enforce(ws: Path) -> None:
    dest = ws / ".lenses-local"
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "lenses-access.json").write_text(json.dumps(_POLICY), encoding="utf-8")


def test_loopback_caller_of_an_open_workspace_can_mutate(ws: Path) -> None:
    got = resolve_access(ws, None, "alpha", session_login=None, client_ip=_LOOPBACK)
    assert got == RepoAccess(True, True, "", _FACILITATOR)


def test_other_loopback_addresses(ws: Path) -> None:
    expected = RepoAccess(True, True, "", _FACILITATOR)
    assert resolve_access(ws, None, "alpha", session_login=None, client_ip="::1") == expected
    assert (
        resolve_access(
            ws, None, "alpha", session_login=None, client_ip="::ffff:127.0.0.1"
        )
        == expected
    )


def test_remote_client_cannot_mutate_without_the_switch(ws: Path) -> None:
    got = resolve_access(ws, None, "alpha", session_login=None, client_ip="10.0.0.5")
    assert got.can_read is True
    assert got.can_mutate is False
    assert got.reason == REASON_CLIENT
    assert got.actor == ANONYMOUS


def test_a_remote_client_without_a_name_cannot_mutate_even_with_the_switch(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """F-D-003: a decision is recorded under a name. Until then this case could mutate as 'anonymous'."""
    monkeypatch.setenv("LENSES_ALLOW_ACTIONS", "1")
    got = resolve_access(ws, None, "alpha", session_login=None, client_ip="10.0.0.5")
    assert got.can_read is True
    assert got.can_mutate is False
    assert got.reason == REASON_SIGN_IN
    assert got.actor == ANONYMOUS


def test_a_signed_in_remote_client_with_the_switch_can_mutate(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LENSES_ALLOW_ACTIONS", "1")
    got = resolve_access(ws, None, "alpha", session_login="mel", client_ip="10.0.0.5")
    assert got == RepoAccess(True, True, "", "mel")


def test_the_client_reason_comes_before_the_sign_in_reason(ws: Path) -> None:
    got = resolve_access(ws, None, "alpha", session_login=None, client_ip="10.0.0.5")
    assert got.reason == REASON_CLIENT


def test_names_that_are_not_repositories_cannot_be_read(ws: Path) -> None:
    for name in ("nosuch", "../alpha", "alpha/docs", ".lenses-local", ""):
        got = resolve_access(ws, None, name, session_login=None, client_ip=_LOOPBACK)
        assert got.can_read is False, name
        assert got.can_mutate is False, name


def test_a_repository_that_cannot_be_written_is_read_only(ws: Path) -> None:
    target = ws / "alpha"
    target.chmod(0o555)
    try:
        got = resolve_access(ws, None, "alpha", session_login=None, client_ip=_LOOPBACK)
        assert got.can_read is True
        assert got.can_mutate is False
        assert got.reason == REASON_READ_ONLY
    finally:
        target.chmod(0o755)


def test_the_client_reason_comes_first(ws: Path) -> None:
    target = ws / "alpha"
    target.chmod(0o555)
    try:
        got = resolve_access(ws, None, "alpha", session_login=None, client_ip="10.0.0.5")
        assert got.reason == REASON_CLIENT
    finally:
        target.chmod(0o755)


def test_a_session_login_is_the_actor(ws: Path) -> None:
    got = resolve_access(
        ws, None, "alpha", session_login="  ada  ", client_ip=_LOOPBACK
    )
    assert got.actor == "ada"


def test_no_session_cannot_read_when_access_is_enforced(ws: Path) -> None:
    _enforce(ws)
    got = resolve_access(ws, None, "alpha", session_login=None, client_ip=_LOOPBACK)
    assert got.can_read is False
    assert got.can_mutate is False
    assert got.actor == ANONYMOUS


def test_a_viewer_reads_and_cannot_mutate(ws: Path) -> None:
    _enforce(ws)
    got = resolve_access(ws, None, "alpha", session_login="vera", client_ip=_LOOPBACK)
    assert got.can_read is True
    assert got.can_mutate is False
    assert got.reason == REASON_READ_ONLY
    assert got.actor == "vera"


def test_a_member_can_mutate(ws: Path) -> None:
    _enforce(ws)
    got = resolve_access(ws, None, "alpha", session_login="mel", client_ip=_LOOPBACK)
    assert got == RepoAccess(True, True, "", "mel")


def test_a_member_of_one_repository_cannot_read_another(ws: Path) -> None:
    _enforce(ws)
    got = resolve_access(ws, None, "beta", session_login="mel", client_ip=_LOOPBACK)
    assert got.can_read is False
    assert got.can_mutate is False


def test_a_login_outside_the_policy_cannot_read(ws: Path) -> None:
    _enforce(ws)
    got = resolve_access(ws, None, "alpha", session_login="eve", client_ip=_LOOPBACK)
    assert got.can_read is False


def test_a_super_admin_can_mutate_everywhere(ws: Path) -> None:
    _enforce(ws)
    for repo in ("alpha", "beta"):
        got = resolve_access(ws, None, repo, session_login="root", client_ip=_LOOPBACK)
        assert got.can_mutate is True, repo


def test_a_member_from_a_remote_client_needs_the_switch(
    ws: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _enforce(ws)
    blocked = resolve_access(
        ws, None, "alpha", session_login="mel", client_ip="10.0.0.5"
    )
    assert blocked.can_mutate is False
    assert blocked.reason == REASON_CLIENT
    monkeypatch.setenv("LENSES_ALLOW_ACTIONS", "1")
    allowed = resolve_access(
        ws, None, "alpha", session_login="mel", client_ip="10.0.0.5"
    )
    assert allowed.can_mutate is True


def test_open_access() -> None:
    assert open_access()("anything") == RepoAccess(True, True, "", _FACILITATOR)
    assert open_access(read_only=True)("alpha") == RepoAccess(
        True, False, "read_only", _FACILITATOR
    )
    assert open_access(actor="ada")("alpha").actor == "ada"
