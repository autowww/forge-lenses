"""Every ``POST /api/requirements`` runs through one pipeline. Routes are a table."""

from __future__ import annotations

import hashlib
import threading
import urllib.parse
from pathlib import Path
from typing import Any, Callable

from lenses.requirements.access import AccessFor
from lenses.requirements.approvals import ActionRefused, approve_evidence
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

_PREFIX = "/api/requirements"
_NOT_FOUND = {"ok": False, "error": "not_found", "detail": "No requirements resource exists at this path."}
_CLIENT = {
    "ok": False,
    "error": "allowed_from_loopback_or_lenses_allow_actions",
    "detail": "Actions are accepted from the computer that runs Lenses, or from anywhere when LENSES_ALLOW_ACTIONS is set.",
}
_READ_ONLY = {"ok": False, "error": "read_only", "detail": "You have read-only access to this repository."}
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
    try:
        _answer(
            workspace_root=workspace_root,
            post_path=post_path,
            body=body,
            idempotency_key=idempotency_key,
            access_for=access_for,
            client_allowed=client_allowed,
            send_json=send_json,
            deploy_enabled=deploy_enabled,
        )
    except IdempotencyRefused as refused:
        send_json(refused.status, refused.as_body())
    except Exception as exc:
        send_json(
            500,
            {"ok": False, "error": "mutation_failed", "detail": type(exc).__name__},
        )
    return True


def _answer(
    *,
    workspace_root: Path,
    post_path: str,
    body: dict[str, Any],
    idempotency_key: str | None,
    access_for: AccessFor,
    client_allowed: bool,
    send_json: SendJson,
    deploy_enabled: bool,
) -> None:
    matched = _match(post_path)
    if matched is None:
        send_json(404, _NOT_FOUND)
        return
    raw_key, route = matched
    try:
        repo, epic_id = split_key(raw_key)
    except ValueError:
        send_json(
            400,
            {
                "ok": False,
                "error": "invalid_key",
                "detail": f"Invalid requirement key {raw_key!r}.",
            },
        )
        return
    if not client_allowed:
        send_json(403, _CLIENT)
        return
    access = access_for(repo)
    if not _discovered(workspace_root, repo) or not access.can_read:
        send_json(
            404,
            {
                "ok": False,
                "error": "requirement_not_found",
                "detail": f"No requirements repository is named {repo}.",
            },
        )
        return
    if not access.can_mutate:
        send_json(403, _READ_ONLY)
        return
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
    if replayed or from_ledger:
        send_json(status, payload, extra_headers={"Idempotent-Replay": "true"})
        return
    send_json(status, payload)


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


_ROUTES: dict[str, Callable[..., None]] = {"evidence/approve": _approve_evidence}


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
