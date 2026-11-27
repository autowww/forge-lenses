"""Requirement keys: ``<repo>:<EPIC_ID>``.

Kept apart from the read model so the ledger and the approvals can use a key
without importing the modules that read them.
"""

from __future__ import annotations

import re

_EPIC_ID = re.compile(r"^M\d+E\d+$")


def make_key(repo: str, epic_id: str) -> str:
    """Requirement key ``<repo>:<EPIC_ID>``."""
    return f"{repo}:{epic_id}"


def split_key(key: str) -> tuple[str, str]:
    """Return ``(repo, EPIC_ID)``. The Epic id is upper-cased.

    The repository name must be non-empty, must not start with ``.``, and must
    not contain ``/``, ``\\`` or ``:``. The Epic id must be ``M<digits>E<digits>``.
    """
    repo, sep, raw = str(key).partition(":")
    epic_id = raw.upper()
    if (
        not sep
        or not repo
        or repo.startswith(".")
        or any(char in repo for char in "/\\:")
        or ":" in raw
        or _EPIC_ID.fullmatch(epic_id) is None
    ):
        raise ValueError(f"invalid requirement key: {key!r}")
    return repo, epic_id
