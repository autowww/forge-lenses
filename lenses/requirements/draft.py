"""Ask Astra medium for one requirement draft. This module writes nothing."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Callable

ASTRA_MODEL = "chatgpt-6-astra-medium"
NOT_RETURNED = "The draft was not returned."
_INVALID_TITLE = "A requirement needs a title of one line, up to 120 characters."

Complete = Callable[[Path, str], str | None]


def draft_requirement(
    workspace_root: Path,
    *,
    title: str,
    complete: Complete | None = None,
) -> dict[str, Any]:
    """Return an outcome and criteria, or a refusal. No files are written."""
    text = _one_line(title, 120)
    if text is None:
        return {"ok": False, "error": "invalid_title", "detail": _INVALID_TITLE}
    caller = complete or _complete
    raw = caller(Path(workspace_root), _prompt(text))
    parsed = _parse(raw)
    if parsed is None:
        return {"ok": False, "error": "draft_not_returned", "detail": NOT_RETURNED}
    outcome, criteria = parsed
    return {"ok": True, "outcome": outcome, "criteria": criteria}


def _prompt(title: str) -> str:
    return (
        "Draft one software requirement titled "
        f"{json.dumps(title)}. "
        "Reply with JSON only, no markdown. "
        'The shape is {"outcome":"<one sentence>","criteria":["<one sentence>"]}. '
        "Use 3 to 6 criteria. Each criterion is one acceptance sentence a test can check. "
        "Do not include a line break inside a sentence."
    )


def _complete(workspace_root: Path, message: str) -> str | None:
    from lenses.llm_completions import complete_user_message
    from lenses.llm_http import http_post_json
    from lenses.llm_resolve import merged_secret_keys
    from lenses.llm_settings_store import load_raw, merged_openai_compat_base_url

    raw = load_raw(workspace_root)
    keys = merged_secret_keys(raw)
    base = merged_openai_compat_base_url(raw).rstrip("/")
    # Open WebUI API keys are allowed on /api/chat/completions, not /api/v1/.
    if base.endswith("/api"):
        return _open_webui_text(base, message, keys.get("openai_compatible") or "", http_post_json)
    out = complete_user_message(
        "openai_compatible",
        message,
        ASTRA_MODEL,
        keys,
        openai_compat_base_url=base or None,
    )
    if not out.get("ok"):
        return None
    text = out.get("text")
    return text if isinstance(text, str) and text.strip() else None


def _open_webui_text(base: str, message: str, key: str, post: Callable[..., dict[str, Any]]) -> str | None:
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    out = post(
        f"{base}/chat/completions",
        {"model": ASTRA_MODEL, "messages": [{"role": "user", "content": message}]},
        headers,
        timeout=180,
    )
    if not isinstance(out, dict) or out.get("_transport_error"):
        return None
    choices = out.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        return None
    msg = choices[0].get("message")
    if not isinstance(msg, dict):
        return None
    text = msg.get("content")
    return text.strip() if isinstance(text, str) and text.strip() else None


def _parse(raw: str | None) -> tuple[str, list[str]] | None:
    if not isinstance(raw, str) or not raw.strip():
        return None
    text = raw.strip()
    fenced = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", text, flags=re.DOTALL)
    if fenced is not None:
        text = fenced.group(1).strip()
    try:
        document = json.loads(text)
    except json.JSONDecodeError:
        return None
    if not isinstance(document, dict):
        return None
    outcome = _one_line(document.get("outcome"), 2000)
    criteria = _criteria(document.get("criteria"))
    if outcome is None or criteria is None:
        return None
    return outcome, criteria


def _one_line(value: Any, limit: int) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    if not text or len(text) > limit or "\n" in text or "\r" in text:
        return None
    return text


def _criteria(value: Any) -> list[str] | None:
    if not isinstance(value, list) or not 1 <= len(value) <= 12:
        return None
    lines: list[str] = []
    for item in value:
        line = _one_line(item, 300)
        if line is None:
            return None
        lines.append(line)
    return lines
