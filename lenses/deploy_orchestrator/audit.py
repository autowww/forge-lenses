"""Append-only JSONL audit log for deploy orchestration."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def audit_log_path(workspace_root: Path) -> Path:
    local = workspace_root.resolve() / ".lenses-local"
    local.mkdir(parents=True, exist_ok=True)
    return local / "deploy-orchestration-audit.jsonl"


def append_audit(workspace_root: Path, event: str, *, payload: dict[str, Any] | None = None) -> None:
    line = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "event": str(event or "").strip() or "unknown",
        "payload": payload or {},
    }
    path = audit_log_path(workspace_root)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(line, separators=(",", ":"), sort_keys=True) + "\n")
