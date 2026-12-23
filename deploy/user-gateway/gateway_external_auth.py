"""Google OAuth finish handoff for allowlisted Forge app hostnames (WebUI, MLflow)."""

from __future__ import annotations

import os
import urllib.parse

_EXT_PREFIX = "/__forge_ext:"
_DEFAULT_ALLOWED = (
    "https://webui.forgedc.net",
    "https://mlflow.forgedc.net",
    "https://mlx.forgedc.net",
    "https://granite.forgedc.net",
    "https://mercury.forgedc.net",
)


def allowed_external_origins() -> frozenset[str]:
    extra = (os.environ.get("LENSES_GATEWAY_EXTERNAL_AUTH_ORIGINS") or "").strip()
    items = list(_DEFAULT_ALLOWED)
    if extra:
        for part in extra.split(","):
            origin = part.strip().rstrip("/")
            if origin.startswith("https://"):
                items.append(origin)
    return frozenset(dict.fromkeys(items))


def _normalize_origin(url: str) -> str | None:
    text = (url or "").strip()
    if not text:
        return None
    if text.startswith("/"):
        return None
    parsed = urllib.parse.urlparse(text)
    if parsed.scheme not in ("https",):
        return None
    if not parsed.netloc:
        return None
    origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
    return origin


def resolve_external_return_to(raw: str) -> str | None:
    """Return packed state value when *raw* is an allowlisted app origin or URL under one."""
    origin = _normalize_origin(raw)
    if origin is None:
        parsed = urllib.parse.urlparse(raw)
        if parsed.scheme == "https" and parsed.netloc:
            origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
        else:
            return None
    if origin not in allowed_external_origins():
        return None
    return f"{_EXT_PREFIX}{origin}"


def unpack_external_return(packed: str) -> str | None:
    text = (packed or "").strip()
    if not text.startswith(_EXT_PREFIX):
        return None
    origin = text[len(_EXT_PREFIX) :].strip().rstrip("/")
    if origin not in allowed_external_origins():
        return None
    return origin


def external_finish_url(origin: str, ticket: str) -> str:
    base = origin.rstrip("/")
    return f"{base}/_forge_auth/finish?ticket={urllib.parse.quote(ticket, safe='')}"