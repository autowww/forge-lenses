"""Feature flag for Fleet environment provisioning."""

from __future__ import annotations

import os


def experimental_environments_enabled() -> bool:
    """On by default. Set ``LENSES_EXPERIMENTAL_ENVIRONMENTS=0`` to disable."""
    raw = (os.environ.get("LENSES_EXPERIMENTAL_ENVIRONMENTS") or "").strip().lower()
    if raw in ("0", "false", "no", "off"):
        return False
    return True
