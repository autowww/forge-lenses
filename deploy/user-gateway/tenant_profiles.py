"""Google-connected profiles (Cursor, ChatGPT, Gemini) per Lenses tenant."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

PROFILE_PROVIDERS: tuple[str, ...] = ("cursor", "chatgpt", "gemini")

_PROVIDER_LABELS: dict[str, str] = {
    "cursor": "Cursor",
    "chatgpt": "ChatGPT",
    "gemini": "Gemini",
}

_PROFILE_STATUS = frozenset({"missing", "pending", "connected"})


def default_profiles() -> dict[str, dict[str, str]]:
    return {p: {"status": "missing", "signin_email": ""} for p in PROFILE_PROVIDERS}


def normalize_profiles(raw: Any) -> dict[str, dict[str, str]]:
    out = default_profiles()
    if not isinstance(raw, dict):
        return out
    for provider in PROFILE_PROVIDERS:
        row = raw.get(provider)
        if not isinstance(row, dict):
            continue
        status = str(row.get("status") or "missing").strip().lower()
        if status not in _PROFILE_STATUS:
            status = "missing"
        email = str(row.get("signin_email") or "").strip().lower()
        out[provider] = {"status": status, "signin_email": email}
    return out


def merge_profile_row(tenant: dict[str, Any], provider: str, row: dict[str, str]) -> None:
    profiles = tenant.setdefault("profiles", default_profiles())
    if not isinstance(profiles, dict):
        profiles = default_profiles()
        tenant["profiles"] = profiles
    profiles[provider] = {
        "status": row.get("status", "missing"),
        "signin_email": row.get("signin_email", ""),
    }


def provider_label(provider: str) -> str:
    return _PROFILE_LABELS.get(provider, provider.title())


def profile_connected(tenant: dict[str, Any] | None, provider: str) -> bool:
    if not tenant or provider not in PROFILE_PROVIDERS:
        return False
    profiles = normalize_profiles(tenant.get("profiles"))
    row = profiles.get(provider) or {}
    return str(row.get("status")) == "connected" and bool(str(row.get("signin_email") or "").strip())


def openwebui_models_for_tenant(tenant: dict[str, Any] | None) -> list[str]:
    """Model ids exposed to Open WebUI for this tenant (connected web profiles only)."""
    out: list[str] = []
    if not tenant:
        return out
    for provider in ("chatgpt", "gemini"):
        if profile_connected(tenant, provider):
            out.append(f"tenant-{provider}")
    return out


def tenant_profiles_snapshot(tenant: dict[str, Any] | None) -> dict[str, dict[str, str]]:
    if not tenant:
        return default_profiles()
    return deepcopy(normalize_profiles(tenant.get("profiles")))