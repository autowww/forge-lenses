"""Idempotency-Key check, fingerprint and answer store.

One key runs its action at most once. The disk is the only store, so a
restarted server replays the same answers. Locks come from a fixed set of 64.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import threading
from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_KEY = re.compile(r"[A-Za-z0-9._:-]{8,128}")
_REQUIRED = "This action needs an Idempotency-Key header."
_INVALID = (
    "The Idempotency-Key header must be 8 to 128 letters, digits, dots, "
    "underscores, colons or hyphens."
)
_REUSED = "This Idempotency-Key was already used for a different request."
_LOCKS = tuple(threading.Lock() for _ in range(64))


class IdempotencyRefused(Exception):
    """A key was refused, or reused for a different request."""

    status: int
    error: str
    detail: str

    def __init__(self, status: int, error: str, detail: str) -> None:
        super().__init__(detail)
        self.status = status
        self.error = error
        self.detail = detail

    def as_body(self) -> dict[str, Any]:
        return {"ok": False, "error": self.error, "detail": self.detail}


def check_key(value: Any) -> str:
    """Return the key, or raise ``IdempotencyRefused`` for the two 400 answers."""
    if value is None or value == "":
        raise IdempotencyRefused(400, "idempotency_key_required", _REQUIRED)
    if not isinstance(value, str) or _KEY.fullmatch(value) is None:
        raise IdempotencyRefused(400, "invalid_idempotency_key", _INVALID)
    return value


def fingerprint(actor: str, path: str, body: dict[str, Any]) -> str:
    """SHA-256 hex of the canonical JSON of ``[actor, path, body]``."""
    encoded = json.dumps(
        [actor, path, body],
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def store_path(workspace_root: Path, key: str) -> Path:
    """Path of the stored answer. The key itself is not part of the path."""
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
    return (
        Path(workspace_root)
        / ".lenses-local"
        / "requirements-idempotency"
        / digest[:2]
        / f"{digest}.json"
    )


def run_once(
    workspace_root: Path,
    key: str,
    request_fingerprint: str,
    action: Callable[[], tuple[int, dict[str, Any]]],
    *,
    now: datetime | None = None,
) -> tuple[int, dict[str, Any], bool]:
    """Return ``(status, body, replayed)``. The lock is held while ``action`` runs."""
    path = store_path(workspace_root, key)
    with _lock_for(key):
        stored = _read_store(path)
        if stored is not None:
            if stored["fingerprint"] != request_fingerprint:
                raise IdempotencyRefused(422, "idempotency_key_reused", _REUSED)
            return stored["status"], stored["body"], True
        status, body = action()
        if status >= 500:
            return status, body, False
        saved = _json_body(body)
        _write_store(
            path,
            {
                "body": saved,
                "created_at": _timestamp(now),
                "fingerprint": request_fingerprint,
                "status": status,
            },
        )
        return status, saved, False


def _lock_for(key: str) -> threading.Lock:
    slot = hashlib.sha256(key.encode("utf-8")).digest()[0] % 64
    return _LOCKS[slot]


def _read_store(path: Path) -> dict[str, Any] | None:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not _is_record(value):
        return None
    return value


def _is_record(value: Any) -> bool:
    if not isinstance(value, dict):
        return False
    status = value.get("status")
    return (
        isinstance(value.get("fingerprint"), str)
        and type(status) is int
        and isinstance(value.get("body"), dict)
        and isinstance(value.get("created_at"), str)
    )


def _json_body(body: dict[str, Any]) -> dict[str, Any]:
    try:
        encoded = json.dumps(body, ensure_ascii=False)
    except (TypeError, ValueError) as exc:
        raise ValueError("body is not JSON") from exc
    loaded = json.loads(encoded)
    if not isinstance(loaded, dict):
        raise ValueError("body is not JSON")
    return loaded


def _write_store(path: Path, record: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(
        record, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    )
    temporary = path.with_name(f".{path.name}.tmp")
    try:
        temporary.write_text(payload, encoding="utf-8")
        os.replace(temporary, path)
    finally:
        if temporary.exists():
            temporary.unlink()


def _timestamp(now: datetime | None) -> str:
    if now is None:
        moment = datetime.now(timezone.utc)
    elif now.tzinfo is None:
        moment = now.replace(tzinfo=timezone.utc)
    else:
        moment = now.astimezone(timezone.utc)
    return moment.strftime("%Y-%m-%dT%H:%M:%SZ")
