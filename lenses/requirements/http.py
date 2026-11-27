"""HTTP handler for ``GET /api/requirements``."""

from __future__ import annotations

import urllib.parse
from pathlib import Path
from typing import Any, Callable

from lenses.requirements.access import AccessFor
from lenses.requirements.read_model import build_requirements_list
from lenses.requirements.record import build_requirement_record

SendJson = Callable[[int, dict[str, Any]], None]

_LIST = "/api/requirements"
_RECORD_STATUS = {"invalid_key": 400, "requirement_not_found": 404}


def handle_requirements_get(
    *,
    workspace_root: Path,
    path: str,
    query: str,
    send_json: SendJson,
    read_only: bool = False,
    deploy_enabled: bool = True,
    access_for: AccessFor | None = None,
) -> bool:
    """Serve the requirements list or one record.

    Return False when *path* is not this handler's.
    """
    if path != _LIST and not path.startswith(_LIST + "/"):
        return False
    if path == _LIST:
        _send_list(
            workspace_root,
            query,
            send_json,
            read_only=read_only,
            deploy_enabled=deploy_enabled,
            access_for=access_for,
        )
        return True
    segment = path[len(_LIST) + 1 :]
    if not segment or "/" in segment:
        send_json(
            404,
            {
                "ok": False,
                "error": "not_found",
                "detail": "No requirements resource exists at this path.",
            },
        )
        return True
    _send_record(
        workspace_root,
        urllib.parse.unquote(segment),
        send_json,
        read_only=read_only,
        deploy_enabled=deploy_enabled,
        access_for=access_for,
    )
    return True


def _send_list(
    workspace_root: Path,
    query: str,
    send_json: SendJson,
    *,
    read_only: bool,
    deploy_enabled: bool,
    access_for: AccessFor | None,
) -> None:
    repo_filter = urllib.parse.parse_qs(query or "").get("repo")
    try:
        payload = build_requirements_list(
            workspace_root,
            repo_filter=repo_filter,
            read_only=read_only,
            deploy_enabled=deploy_enabled,
            access_for=access_for,
        )
    except Exception as exc:
        send_json(500, _read_model_failed(exc))
        return
    send_json(200, payload)


def _send_record(
    workspace_root: Path,
    key: str,
    send_json: SendJson,
    *,
    read_only: bool,
    deploy_enabled: bool,
    access_for: AccessFor | None,
) -> None:
    try:
        payload = build_requirement_record(
            workspace_root,
            key,
            read_only=read_only,
            deploy_enabled=deploy_enabled,
            access_for=access_for,
        )
    except Exception as exc:
        send_json(500, _read_model_failed(exc))
        return
    if payload.get("ok") is False:
        error = str(payload.get("error") or "")
        send_json(_RECORD_STATUS.get(error, 500), payload)
        return
    send_json(200, payload)


def _read_model_failed(exc: Exception) -> dict[str, Any]:
    return {"ok": False, "error": "read_model_failed", "detail": type(exc).__name__}
