"""What one caller may do in one repository.

Every answer comes from ``project_access_bundle``, ``client_may_run_shell_actions``
and ``_is_loopback_client``. This module adds no path, role or writability rules.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from lenses.serve_rbac import LOCAL_LOOPBACK_FACILITATOR_LOGIN, project_access_bundle
from lenses.shell_actions import _is_loopback_client, client_may_run_shell_actions

ANONYMOUS = "anonymous"
REASON_CLIENT = "allowed_from_loopback_or_lenses_allow_actions"
REASON_READ_ONLY = "read_only"


@dataclass(frozen=True)
class RepoAccess:
    can_read: bool
    can_mutate: bool
    reason: str
    actor: str


AccessFor = Callable[[str], RepoAccess]


def _trimmed_login(session_login: str | None) -> str | None:
    trimmed = (session_login or "").strip()
    return trimmed or None


def resolve_access(
    workspace_root: Path,
    registry: dict[str, Any] | None,
    repo: str,
    *,
    session_login: str | None,
    client_ip: str,
) -> RepoAccess:
    login = _trimmed_login(session_login)
    bundle = project_access_bundle(workspace_root, registry or {}, repo, login)
    can_read = bool(bundle["can_read_project"])
    client_ok = client_may_run_shell_actions(client_ip)
    can_mutate = can_read and client_ok and bool(bundle["can_write_project"])
    if can_mutate:
        reason = ""
    elif not client_ok:
        reason = REASON_CLIENT
    else:
        reason = REASON_READ_ONLY
    if login:
        actor = login
    elif not bundle["enforced"] and _is_loopback_client(client_ip):
        actor = LOCAL_LOOPBACK_FACILITATOR_LOGIN
    else:
        actor = ANONYMOUS
    return RepoAccess(can_read, can_mutate, reason, actor)


def open_access(
    read_only: bool = False,
    actor: str = LOCAL_LOOPBACK_FACILITATOR_LOGIN,
) -> AccessFor:
    """Access for callers with no request: every name is readable."""

    def access(_repo: str) -> RepoAccess:
        return RepoAccess(
            True,
            not read_only,
            REASON_READ_ONLY if read_only else "",
            actor,
        )

    return access
