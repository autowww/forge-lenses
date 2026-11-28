"""Every ``POST /api/requirements`` runs through one pipeline. Routes are a table."""

from __future__ import annotations

import hashlib
import threading
import urllib.parse
from pathlib import Path
from typing import Any, Callable

from lenses.requirements.access import REASON_SIGN_IN, AccessFor
from lenses.requirements.actions import (
    approve_current_plan,
    assign_agent,
    link_run,
    record_element_event,
    refuse_empty_change_folder,
    request_docs_refresh,
    request_fix,
    request_plan,
)
from lenses.requirements.approvals import ActionRefused, approve_evidence
from lenses.requirements.create import create_requirement
from lenses.requirements.idempotency import (
    IdempotencyRefused,
    check_key,
    fingerprint,
    run_once,
)
from lenses.requirements.keys import split_key
from lenses.requirements.ledger import find_by_idempotency_key
from lenses.requirements.read_model import discover_repos
from lenses.requirements.record import build_requirement_record
from lenses.requirements.release import request_release

_PREFIX = "/api/requirements"
_NOT_FOUND = {"ok": False, "error": "not_found", "detail": "No requirements resource exists at this path."}
_CLIENT = {
    "ok": False,
    "error": "allowed_from_loopback_or_lenses_allow_actions",
    "detail": "Actions are accepted from the computer that runs Lenses, or from anywhere when LENSES_ALLOW_ACTIONS is set.",
}
_READ_ONLY = {"ok": False, "error": "read_only", "detail": "You have read-only access to this repository."}
_SIGN_IN = {
    "ok": False,
    "error": "sign_in_required",
    "detail": "Sign in first. A decision is recorded under the name of the person who made it.",
}
_RECORD_STATUS = {"invalid_key": 400, "requirement_not_found": 404}
# The server is one process; these serialise decisions inside it. Another process
# writing the same ledger is not excluded (the ledger's own file lock covers the append only).
_DECISION_LOCKS = tuple(threading.Lock() for _ in range(64))

SendJson = Callable[..., None]


def handle_requirements_post(
    *,
    workspace_root: Path,
    post_path: str,
    body: dict[str, Any],
    idempotency_key: str | None,
    access_for: AccessFor,
    client_allowed: bool,
    send_json: SendJson,
    deploy_enabled: bool = True,
) -> bool:
    if post_path != _PREFIX and not post_path.startswith(_PREFIX + "/"):
        return False
    # The answer is worked out first and sent once, outside the try: a connection
    # that closes while the answer is written must not be sent a second answer.
    try:
        status, payload, replay = _answer(
            workspace_root=workspace_root,
            post_path=post_path,
            body=body,
            idempotency_key=idempotency_key,
            access_for=access_for,
            client_allowed=client_allowed,
            deploy_enabled=deploy_enabled,
        )
    except IdempotencyRefused as refused:
        status, payload, replay = refused.status, refused.as_body(), False
    except Exception as exc:
        status, payload, replay = (
            500,
            {"ok": False, "error": "mutation_failed", "detail": type(exc).__name__},
            False,
        )
    if replay:
        send_json(status, payload, extra_headers={"Idempotent-Replay": "true"})
    else:
        send_json(status, payload)
    return True


def _answer(
    *,
    workspace_root: Path,
    post_path: str,
    body: dict[str, Any],
    idempotency_key: str | None,
    access_for: AccessFor,
    client_allowed: bool,
    deploy_enabled: bool,
) -> tuple[int, dict[str, Any], bool]:
    """``(status, body, replay)`` for one request. Sends nothing."""
    if post_path == _PREFIX + "/draft":
        return _answer_draft(
            workspace_root=workspace_root,
            body=body,
            access_for=access_for,
            client_allowed=client_allowed,
        )
    if post_path == _PREFIX:
        return _answer_create(
            workspace_root=workspace_root,
            body=body,
            idempotency_key=idempotency_key,
            access_for=access_for,
            client_allowed=client_allowed,
            deploy_enabled=deploy_enabled,
        )
    matched = _match(post_path)
    if matched is None:
        return 404, _NOT_FOUND, False
    raw_key, route = matched
    try:
        repo, epic_id = split_key(raw_key)
    except ValueError:
        return (
            400,
            {
                "ok": False,
                "error": "invalid_key",
                "detail": f"Invalid requirement key {raw_key!r}.",
            },
            False,
        )
    if not client_allowed:
        return 403, _CLIENT, False
    access = access_for(repo)
    if not _discovered(workspace_root, repo) or not access.can_read:
        return (
            404,
            {
                "ok": False,
                "error": "requirement_not_found",
                "detail": f"No requirements repository is named {repo}.",
            },
            False,
        )
    if not access.can_mutate:
        return 403, _SIGN_IN if access.reason == REASON_SIGN_IN else _READ_ONLY, False
    checked = check_key(idempotency_key)
    canonical = f"{_PREFIX}/{repo}:{epic_id}/{route}"
    digest = fingerprint(access.actor, canonical, body)
    from_ledger = False

    def action() -> tuple[int, dict[str, Any]]:
        nonlocal from_ledger
        status, payload, from_ledger = _perform(
            workspace_root,
            f"{repo}:{epic_id}",
            route,
            body,
            checked,
            access.actor,
            access_for,
            deploy_enabled,
        )
        return status, payload

    status, payload, replayed = run_once(workspace_root, checked, digest, action)
    return status, payload, replayed or from_ledger


def _answer_create(
    *,
    workspace_root: Path,
    body: dict[str, Any],
    idempotency_key: str | None,
    access_for: AccessFor,
    client_allowed: bool,
    deploy_enabled: bool,
) -> tuple[int, dict[str, Any], bool]:
    """``POST /api/requirements``. Sends nothing. Steps 1 to 4 store nothing."""
    if not client_allowed:
        return 403, _CLIENT, False
    repo = _repository_name(body)
    if repo is None:
        return (
            400,
            {
                "ok": False,
                "error": "missing_repository",
                "detail": "Name the repository this requirement belongs to.",
            },
            False,
        )
    access = access_for(repo)
    if not _discovered(workspace_root, repo) or not access.can_read:
        return (
            404,
            {
                "ok": False,
                "error": "requirement_not_found",
                "detail": f"No requirements repository is named {repo}.",
            },
            False,
        )
    if not access.can_mutate:
        return 403, _SIGN_IN if access.reason == REASON_SIGN_IN else _READ_ONLY, False
    checked = check_key(idempotency_key)
    digest = fingerprint(access.actor, _PREFIX, body)
    from_ledger = False

    def action() -> tuple[int, dict[str, Any]]:
        nonlocal from_ledger
        with _decision_lock("create:" + repo):
            try:
                key, from_ledger = create_requirement(
                    workspace_root,
                    repo=repo,
                    body=body,
                    actor=access.actor,
                    idempotency_key=checked,
                )
            except ActionRefused as refused:
                return refused.status, refused.as_body()
            record = build_requirement_record(
                workspace_root,
                key,
                deploy_enabled=deploy_enabled,
                access_for=access_for,
            )
        return 200, record

    status, payload, replayed = run_once(workspace_root, checked, digest, action)
    return status, payload, replayed or from_ledger


def _answer_draft(
    *,
    workspace_root: Path,
    body: dict[str, Any],
    access_for: AccessFor,
    client_allowed: bool,
) -> tuple[int, dict[str, Any], bool]:
    """``POST /api/requirements/draft``. Asks Astra and writes nothing."""
    if not client_allowed:
        return 403, _CLIENT, False
    repo = _repository_name(body)
    if repo is None:
        return (
            400,
            {
                "ok": False,
                "error": "missing_repository",
                "detail": "Name the repository this requirement belongs to.",
            },
            False,
        )
    access = access_for(repo)
    if not _discovered(workspace_root, repo) or not access.can_read:
        return (
            404,
            {
                "ok": False,
                "error": "requirement_not_found",
                "detail": f"No requirements repository is named {repo}.",
            },
            False,
        )
    from lenses.requirements.draft import draft_requirement

    title = body.get("title")
    result = draft_requirement(
        workspace_root,
        title=title if isinstance(title, str) else "",
    )
    status = 400 if result.get("error") == "invalid_title" else 200
    return status, result, False


def _repository_name(body: dict[str, Any]) -> str | None:
    repo = body.get("repo")
    if not isinstance(repo, str):
        return None
    name = repo.strip()
    if name == "":
        return None
    return name


def _perform(
    workspace_root: Path,
    key: str,
    route: str,
    body: dict[str, Any],
    idempotency_key: str,
    actor: str,
    access_for: AccessFor,
    deploy_enabled: bool,
) -> tuple[int, dict[str, Any], bool]:
    # One decision at a time per requirement: the record an action is checked
    # against must still be the current one when its event is appended.
    with _decision_lock(key):
        # An empty change folder matches the Epic and the hub then reads a
        # proposal that is not there. Refuse before that read; a folder that
        # already has a proposal still goes through the record so the next
        # action is checked first.
        if route == "plan/request":
            refused = refuse_empty_change_folder(workspace_root, key)
            if refused is not None:
                return refused.status, refused.as_body(), False
        record = build_requirement_record(
            workspace_root, key, deploy_enabled=deploy_enabled, access_for=access_for
        )
        if record.get("ok") is False:
            error = str(record.get("error") or "")
            return _RECORD_STATUS.get(error, 500), record, False
        if find_by_idempotency_key(workspace_root, key, idempotency_key) is not None:
            return 200, record, True
        try:
            _ROUTES[route](
                workspace_root,
                record,
                body,
                actor=actor,
                idempotency_key=idempotency_key,
            )
        except ActionRefused as refused:
            return refused.status, refused.as_body(), False
        fresh = build_requirement_record(
            workspace_root, key, deploy_enabled=deploy_enabled, access_for=access_for
        )
        return 200, fresh, False


def _approve_evidence(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    approve_evidence(
        workspace_root,
        record,
        requirement_revision=body.get("requirement_revision"),
        plan_revision=body.get("plan_revision"),
        run_id=body.get("run_id"),
        commit=body.get("commit"),
        actor=actor,
        idempotency_key=idempotency_key,
    )


_ROUTES: dict[str, Callable[..., None]] = {
    "evidence/approve": _approve_evidence,
    "plan/request": request_plan,
    "plan/approve": approve_current_plan,
    "assign": assign_agent,
    "fix": request_fix,
    "docs/refresh": request_docs_refresh,
    "runs/link": link_run,
    "element/event": record_element_event,
    "release": request_release,
}


def _match(post_path: str) -> tuple[str, str] | None:
    prefix = _PREFIX + "/"
    if not post_path.startswith(prefix):
        return None
    rest = post_path[len(prefix) :]
    for route in _ROUTES:
        suffix = "/" + route
        if not rest.endswith(suffix):
            continue
        raw = rest[: -len(suffix)]
        if raw and "/" not in raw:
            return urllib.parse.unquote(raw), route
    return None


def _decision_lock(key: str) -> threading.Lock:
    """A lock for one requirement, from a fixed set. Always taken after the idempotency lock."""
    slot = hashlib.sha256(key.encode("utf-8")).digest()[0] % len(_DECISION_LOCKS)
    return _DECISION_LOCKS[slot]


def _discovered(workspace_root: Path, repo: str) -> bool:
    return any(row["name"] == repo for row in discover_repos(workspace_root))
