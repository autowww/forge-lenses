"""Forge request classifier intake for Epic-profile Plan / Spec Flow."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from lenses import llm_chat as llm_chat_api
from lenses.llm_resolve import effective_provider_for_task, providers_with_store


_CLASSIFIER_REL = Path("blueprints/sdlc/templates/forge/forge-request-classifier-intake.prompt.md")
_TRACEABILITY_REL = Path("docs/requirements/TRACEABILITY.md")
_PLACEHOLDER = "<<<PASTE REQUEST HERE>>>"


def _resolve_classifier_prompt(workspace_root: Path) -> str | None:
    wr = workspace_root.resolve()
    candidates = [
        wr / _CLASSIFIER_REL,
        Path.home() / "Code" / _CLASSIFIER_REL,
        wr / "forge-lenses" / "blueprints" / "sdlc" / "templates" / "forge" / "forge-request-classifier-intake.prompt.md",
    ]
    for p in candidates:
        if p.is_file():
            return p.read_text(encoding="utf-8", errors="replace")
    return None


def _repo_base(workspace_root: Path, repo_hint: str) -> Path:
    hint = (repo_hint or "").strip()
    wr = workspace_root.resolve()
    if hint:
        direct = wr / hint
        if direct.is_dir():
            return direct
    return wr


def _append_traceability(repo_base: Path, *, epic_id: str, request_excerpt: str, classifier_excerpt: str) -> str:
    path = repo_base / _TRACEABILITY_REL
    path.parent.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    block = (
        f"\n\n## Classifier intake — {epic_id or 'plan'} ({stamp})\n\n"
        f"**Request (excerpt):** {request_excerpt[:500]}\n\n"
        f"**Classifier output (excerpt):**\n\n```\n{classifier_excerpt[:4000]}\n```\n"
    )
    if path.is_file():
        existing = path.read_text(encoding="utf-8", errors="replace")
        path.write_text(existing.rstrip() + block, encoding="utf-8")
    else:
        path.write_text(
            "# TRACEABILITY\n\nEpic classifier intake notes (markdown-canonical).\n" + block,
            encoding="utf-8",
        )
    return str(path.relative_to(repo_base))


def classify_epic_request(
    workspace_root: Path,
    *,
    request_text: str,
    repo_hint: str = "",
    epic_id: str = "",
    wbs_rel: str = "",
    provider: str | None = None,
    append_traceability: bool = True,
) -> dict[str, Any]:
    """Run Forge classifier prompt via LLM proxy; optionally append TRACEABILITY note."""
    text = (request_text or "").strip()
    if not text:
        return {"ok": False, "error": "missing_request_text"}
    if len(text) > llm_chat_api.MAX_MESSAGE_CHARS:
        return {"ok": False, "error": "request_too_long"}

    prompt_template = _resolve_classifier_prompt(workspace_root)
    if not prompt_template:
        return {"ok": False, "error": "classifier_prompt_missing"}

    body = prompt_template.replace(_PLACEHOLDER, text)
    ctx = ""
    if epic_id:
        ctx += f"\n\nContext: Epic id {epic_id.strip().upper()}."
    if wbs_rel:
        ctx += f" WBS: {wbs_rel.strip()}."
    message = body + ctx

    avail = providers_with_store(workspace_root)
    default_provider = next((k for k, v in avail.items() if v), "openai")
    req_p = (provider or "").strip().lower() or default_provider
    from lenses.llm_settings_store import load_raw

    settings = load_raw(workspace_root)
    pid, _, _ = effective_provider_for_task(
        settings,
        "epic_classifier",
        req_p,
        None,
        workspace_root=workspace_root,
    )
    if not pid:
        return {"ok": False, "error": "no_llm_provider_configured"}

    chat_out = llm_chat_api.chat(pid, message, workspace_root=workspace_root, studio_task_id="epic_classifier")
    if not chat_out.get("ok"):
        return {"ok": False, "error": chat_out.get("error", "llm_failed"), "detail": chat_out.get("detail")}

    reply = str(chat_out.get("text") or chat_out.get("reply") or chat_out.get("content") or "").strip()
    trace_path = ""
    if append_traceability and reply:
        base = _repo_base(workspace_root, repo_hint)
        try:
            trace_path = _append_traceability(
                base,
                epic_id=epic_id.strip().upper() or "INTAKE",
                request_excerpt=text,
                classifier_excerpt=reply,
            )
        except OSError as exc:
            return {"ok": False, "error": "traceability_write_failed", "detail": str(exc), "classification": reply}

    classification_type = ""
    m = re.search(r"\*\*Primary classification:\*\*\s*([^\n]+)", reply, re.I)
    if m:
        classification_type = m.group(1).strip()

    return {
        "ok": True,
        "classification": reply,
        "classification_type": classification_type,
        "traceability_path": trace_path,
        "provider": pid,
        "model": chat_out.get("model"),
    }
