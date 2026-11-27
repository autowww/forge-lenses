"""Append-only event ledger for one requirement.

One file per requirement, under ``<workspace>/.lenses-local/requirements``.
A line is written once. Readers skip a line that is not an event.
"""

from __future__ import annotations

import json
import os
import re
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from lenses.requirements.read_model import make_key, split_key

try:
    import fcntl as _fcntl
except ImportError:
    _fcntl = None

_EVENT_TYPE = re.compile(r"^[a-z][a-z_]*(\.[a-z][a-z_]*)+$")
_FILE_LOCKS: dict[str, threading.Lock] = {}
_FILE_LOCKS_GUARD = threading.Lock()


def ledger_path(workspace_root: Path, key: str) -> Path:
    """``<workspace>/.lenses-local/requirements/<repo>/<EPIC>.events.jsonl``."""
    repo, epic_id = split_key(key)
    return (
        Path(workspace_root)
        / ".lenses-local"
        / "requirements"
        / repo
        / f"{epic_id}.events.jsonl"
    )


def read_events(workspace_root: Path, key: str) -> list[dict[str, Any]]:
    """Events in the ledger, oldest first. A missing file is an empty ledger."""
    path = ledger_path(workspace_root, key)
    if not path.is_file():
        return []
    return _events_in(path.read_bytes())


def find_by_idempotency_key(
    workspace_root: Path, key: str, idempotency_key: str
) -> dict[str, Any] | None:
    """The first event carrying ``idempotency_key``, or ``None`` when it is empty."""
    if idempotency_key == "":
        ledger_path(workspace_root, key)
        return None
    for event in read_events(workspace_root, key):
        if event.get("idempotency_key") == idempotency_key:
            return event
    return None


def append_event(
    workspace_root: Path,
    key: str,
    *,
    type: str,
    actor: str,
    requirement_revision: str = "",
    plan_revision: str = "",
    run_id: str = "",
    commit: str = "",
    correlation_id: str = "",
    idempotency_key: str = "",
    payload: dict[str, Any] | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Append one event and return the stored record."""
    repo, epic_id = split_key(key)
    if not isinstance(type, str) or _EVENT_TYPE.fullmatch(type) is None:
        raise ValueError(f"invalid event type: {type!r}")
    if not isinstance(actor, str) or actor == "":
        raise ValueError("actor is empty")
    body = _payload_object(payload)
    path = ledger_path(workspace_root, key)
    stamp = _timestamp(now)
    with _file_lock(path):
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("ab+") as handle:
            fd = handle.fileno()
            locked = False
            if _fcntl is not None:
                _fcntl.flock(fd, _fcntl.LOCK_EX)
                locked = True
            try:
                handle.seek(0)
                existing = handle.read()
                event = {
                    "actor": actor,
                    "commit": commit,
                    "correlation_id": correlation_id,
                    "idempotency_key": idempotency_key,
                    "key": make_key(repo, epic_id),
                    "payload": body,
                    "plan_revision": plan_revision,
                    "requirement_revision": requirement_revision,
                    "run_id": run_id,
                    "seq": _next_seq(existing),
                    "ts": stamp,
                    "type": type,
                }
                blob = _line(event)
                if existing and not existing.endswith(b"\n"):
                    blob = b"\n" + blob
                handle.seek(0, os.SEEK_END)
                handle.write(blob)
                handle.flush()
                os.fsync(fd)
            finally:
                if locked and _fcntl is not None:
                    _fcntl.flock(fd, _fcntl.LOCK_UN)
    return event


def _payload_object(payload: dict[str, Any] | None) -> dict[str, Any]:
    if payload is None:
        return {}
    if not isinstance(payload, dict):
        raise ValueError("payload must be an object")
    try:
        encoded = json.dumps(payload, ensure_ascii=False)
    except (TypeError, ValueError) as exc:
        raise ValueError("payload is not JSON") from exc
    loaded = json.loads(encoded)
    if not isinstance(loaded, dict):
        raise ValueError("payload must be an object")
    return loaded


def _timestamp(now: datetime | None) -> str:
    if now is None:
        moment = datetime.now(timezone.utc)
    elif now.tzinfo is None:
        moment = now.replace(tzinfo=timezone.utc)
    else:
        moment = now.astimezone(timezone.utc)
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")


def _file_lock(path: Path) -> threading.Lock:
    token = os.fspath(path.resolve())
    with _FILE_LOCKS_GUARD:
        lock = _FILE_LOCKS.get(token)
        if lock is None:
            lock = threading.Lock()
            _FILE_LOCKS[token] = lock
        return lock


def _line(event: dict[str, Any]) -> bytes:
    text = json.dumps(
        event, sort_keys=True, ensure_ascii=False, separators=(",", ":")
    )
    return (text + "\n").encode("utf-8")


def _events_in(data: bytes) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    for raw in data.splitlines():
        event = _parse_event(raw)
        if event is not None:
            events.append(event)
    return events


def _parse_event(raw: bytes) -> dict[str, Any] | None:
    try:
        text = raw.decode("utf-8").strip()
    except UnicodeDecodeError:
        return None
    if not text:
        return None
    try:
        value = json.loads(text)
    except json.JSONDecodeError:
        return None
    if not isinstance(value, dict):
        return None
    seq = value.get("seq")
    if type(seq) is not int:
        return None
    return value


def _next_seq(data: bytes) -> int:
    seqs = [event["seq"] for event in _events_in(data)]
    return (max(seqs) if seqs else 0) + 1
