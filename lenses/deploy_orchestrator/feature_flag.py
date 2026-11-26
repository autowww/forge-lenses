"""Feature flag for deploy orchestration pipeline (ADR-020)."""

from __future__ import annotations

import os


def experimental_deploy_orchestration_enabled() -> bool:
    """On by default. Set ``LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=0`` to disable."""
    raw = (os.environ.get("LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION") or "").strip().lower()
    if raw in ("0", "false", "no", "off"):
        return False
    return True
