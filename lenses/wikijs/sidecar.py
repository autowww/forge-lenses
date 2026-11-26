"""Wiki.js sidecar health and configuration."""

from __future__ import annotations

import os
import urllib.error
import urllib.request
from typing import Any


def wikijs_enabled() -> bool:
    raw = (os.environ.get("LENSES_EXPERIMENTAL_WIKIJS") or "").strip().lower()
    return raw in ("1", "true", "yes", "on")


def wikijs_port() -> int:
    raw = (os.environ.get("LENSES_WIKIJS_PORT") or "9788").strip()
    try:
        return int(raw)
    except ValueError:
        return 9788


def sidecar_base_url() -> str:
    return f"http://127.0.0.1:{wikijs_port()}"


def sidecar_health() -> dict[str, Any]:
    if not wikijs_enabled():
        return {"ok": True, "enabled": False, "sidecar_up": False}
    url = f"{sidecar_base_url()}/healthz"
    try:
        with urllib.request.urlopen(url, timeout=2.0) as resp:
            code = resp.getcode()
    except (urllib.error.URLError, TimeoutError, OSError):
        return {
            "ok": False,
            "enabled": True,
            "sidecar_up": False,
            "error": "sidecar_down",
            "detail": "Start forge-lenses-wikijs.service (systemd --user).",
            "port": wikijs_port(),
        }
    return {
        "ok": code == 200,
        "enabled": True,
        "sidecar_up": code == 200,
        "port": wikijs_port(),
    }
