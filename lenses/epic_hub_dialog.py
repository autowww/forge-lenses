"""Epic-hub dialog modes. OpenSpec stays the brain; chat text does not Charge."""

from __future__ import annotations

import importlib.util
import json
import re
import uuid
from pathlib import Path
from typing import Any

from lenses.charge_mutate import upsert_epic_on_charge
from lenses.epic_apply.request_builder import build_workcell_request
from lenses.forge_spine import _repo_base

DIALOG_MODES = ("classify", "ask", "plan", "apply", "debug", "verify")
READ_ONLY_MODES = frozenset({"classify", "ask"})
_WORKCELL = {
    "classify": "classify_worker",
    "ask": "ask_worker",
    "plan": "plan_worker",
    "apply": "implementation_worker",
    "debug": "debug_worker",
    "verify": "verify_worker",
}
_CARD_KIND = {"apply": "apply", "debug": "debug", "verify": "verify"}
_APPROVAL_TEXT = re.compile(r"^(looks good|lgtm|approve|approved|ship it)\.?$", re.IGNORECASE)
_EPIC_ID = re.compile(r"^M\d+E\d+$")
_EVIDENCE = None
_EVIDENCE_TRIED = False


def tool_mode_for(dialog_mode: str) -> str:
    if dialog_mode in READ_ONLY_MODES:
        return "read_only"
    return "approval_gated"


def _change_dir(repo_base: Path, change_slug: str) -> Path:
    return repo_base / "openspec" / "changes" / change_slug


def _reply(
    *,
    epic_id: str,
    story_id: str,
    task_id: str,
    change_slug: str,
    change_path: str,
) -> str:
    lines = [f"Epic {epic_id}" if epic_id else "Classify"]
    if story_id:
        lines.append(f"Story {story_id}")
    if task_id:
        lines.append(f"Task {task_id}")
    if change_slug:
        lines.append(f"Change {change_slug}")
    if change_path:
        lines.append(f"Change folder: {change_path}")
    return "\n".join(lines)


def _snapshot(root: Path) -> dict[str, str]:
    if not root.is_dir():
        return {}
    return {
        str(path.relative_to(root)): path.read_text(encoding="utf-8")
        for path in root.rglob("*")
        if path.is_file()
    }


def _repo_wbs_rel(workspace: Path, base: Path, wbs_rel: str) -> str:
    rel = (wbs_rel or "").strip()
    if not rel:
        return rel
    candidate = (workspace / rel).resolve()
    if candidate.is_file():
        try:
            return str(candidate.relative_to(base.resolve()))
        except ValueError:
            return rel
    return rel


def _evidence_module() -> Any | None:
    global _EVIDENCE, _EVIDENCE_TRIED
    if _EVIDENCE_TRIED:
        return _EVIDENCE
    _EVIDENCE_TRIED = True
    path = Path(__file__).resolve().parents[2] / "forge-matrix" / "spaces" / "evidence_card.py"
    if not path.is_file():
        return None
    spec = importlib.util.spec_from_file_location("forge_matrix_evidence_card", path)
    if spec is None or spec.loader is None:
        return None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    _EVIDENCE = module
    return module


def _read_result(path: str) -> dict[str, Any]:
    if not path:
        return {}
    file = Path(path)
    if not file.is_file():
        return {}
    try:
        data = json.loads(file.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}
    return data if isinstance(data, dict) else {}


def _store_fragment(workspace: Path, result: dict[str, Any]) -> None:
    epic_id = str(result.get("epic_id") or "").strip()
    if not epic_id:
        return
    for art in result.get("artifacts") or []:
        source = Path(str(art))
        if source.name != "wbs-fragment.md" or not source.is_file():
            continue
        dest = workspace / ".lenses-local" / "epic-hub-dialog" / epic_id.lower() / "wbs-fragment.md"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(source.read_text(encoding="utf-8"), encoding="utf-8")
        return


def _wbs_file(workspace: Path, base: Path, wbs_rel: str) -> Path | None:
    for candidate in (workspace / wbs_rel, base / wbs_rel):
        if candidate.is_file():
            return candidate
    return None


def _insert_wbs_fragment(workspace: Path, base: Path, wbs_rel: str, epic_id: str) -> bool:
    fragment_path = workspace / ".lenses-local" / "epic-hub-dialog" / epic_id.lower() / "wbs-fragment.md"
    wbs = _wbs_file(workspace, base, wbs_rel)
    if not fragment_path.is_file() or wbs is None:
        return False
    text = wbs.read_text(encoding="utf-8")
    marker = f"#### Epic: {epic_id}"
    if marker in text:
        return False
    fragment = fragment_path.read_text(encoding="utf-8").strip()
    if not fragment:
        return False
    wbs.write_text(text.rstrip() + "\n\n" + fragment + "\n", encoding="utf-8")
    return True


def _deliver_card(
    *,
    run_dir: Path,
    kind: str,
    epic_id: str,
    change_slug: str,
    repo: str,
    workcell: str,
    verdict: str,
    story_id: str = "",
    task_id: str = "",
) -> dict[str, Any]:
    module = _evidence_module()
    if module is None:
        return {"card_path": "", "posted": False, "kept_in_lenses": False}
    card = module.build_evidence_card(
        kind=kind,
        epic_id=epic_id,
        change_slug=change_slug,
        repo=repo,
        workcell=workcell,
        verdict=verdict,
        run_dir=str(run_dir),
        story_id=story_id,
        task_id=task_id,
    )
    delivered = module.deliver_evidence_card(card, run_dir=run_dir, post=module.env_poster())
    return {
        "card_path": str(delivered.get("card_path") or ""),
        "posted": bool(delivered.get("posted")),
        "kept_in_lenses": bool(delivered.get("kept_in_lenses")),
    }


def run_epic_hub_dialog(
    workspace_root: Path,
    *,
    repo_hint: str,
    wbs_rel: str,
    epic_id: str,
    change_slug: str,
    dialog_mode: str,
    message: str,
    story_id: str = "",
    task_id: str = "",
    repair_of: str = "",
    allocate_next: bool = False,
) -> dict[str, Any]:
    """Run one epic-hub mode. Ask and Classify do not write under ``openspec/``."""
    wr = workspace_root.resolve()
    mode = (dialog_mode or "").strip().lower()
    if mode not in DIALOG_MODES:
        return {"ok": False, "error": "invalid_dialog_mode", "dialog_mode": mode}
    raw_eid = epic_id.strip().upper()
    valid_epic = bool(_EPIC_ID.fullmatch(raw_eid))
    if mode != "classify" and not valid_epic:
        return {"ok": False, "error": "invalid_epic_id"}
    eid = raw_eid if valid_epic else ""
    base = _repo_base(wr, repo_hint)
    slug = (change_slug or "").strip()
    change = _change_dir(base, slug) if slug else base / "openspec"
    change_rel = str(change.relative_to(base)) if slug else ""
    tool_mode = tool_mode_for(mode)
    reply = _reply(
        epic_id=eid,
        story_id=story_id.strip(),
        task_id=task_id.strip(),
        change_slug=slug,
        change_path=change_rel,
    )
    if _APPROVAL_TEXT.match((message or "").strip()):
        return {
            "ok": True,
            "dialog_mode": mode,
            "tool_mode": "read_only",
            "workcell": _WORKCELL[mode],
            "charged": False,
            "reply": reply + "\nAccept plan is a hub action.",
            "change_path": change_rel,
            "epic_id": eid,
            "story_id": story_id.strip(),
            "task_id": task_id.strip(),
        }

    openspec_root = base / "openspec"
    before = _snapshot(openspec_root) if mode in READ_ONLY_MODES else None
    run_key = eid.lower() if eid else "classify"
    run_dir = wr / ".lenses-local" / "epic-hub-dialog" / run_key
    run_dir.mkdir(parents=True, exist_ok=True)
    forge_run_id = f"frun_{run_key}_{uuid.uuid4().hex[:12]}"
    repo_wbs = _repo_wbs_rel(wr, base, wbs_rel)
    if mode == "apply":
        request = build_workcell_request(
            workspace_root=wr,
            epic_id=eid,
            change_slug=slug,
            openspec_dir=change,
            repo_hint=repo_hint,
            spec_excerpt="",
            wbs_rel=wbs_rel,
            story_id=story_id,
            task_id=task_id,
            repair_of=repair_of,
        )
        request["forge_run_id"] = forge_run_id
    else:
        launch: dict[str, Any] = {
            "repo": str(base),
            "message": message,
            "change_slug": slug,
            "openspec_dir": str(change),
            "wbs_rel": repo_wbs,
        }
        if mode == "plan" and allocate_next:
            milestone = eid.split("E", 1)[0] if eid else ""
            if not re.fullmatch(r"M\d+", milestone):
                return {"ok": False, "error": "milestone_required"}
            launch["milestone_id"] = milestone
        elif eid:
            launch["epic_id"] = eid
        if story_id.strip():
            launch["story_id"] = story_id.strip()
        if task_id.strip():
            launch["task_id"] = task_id.strip()
        if repair_of.strip():
            launch["repair_of"] = repair_of.strip()
        request = {
            "schema": "forge.workcell_request.v1",
            "forge_run_id": forge_run_id,
            "workcell": _WORKCELL[mode],
            "role": _WORKCELL[mode],
            "mode": tool_mode,
            "launch_pack": launch,
        }
    request_path = run_dir / "workcell-request.json"
    request_path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")
    result_path = "" if mode == "apply" else _call_workcell(mode, request_path, run_dir / "out")
    if before is not None and _snapshot(openspec_root) != before:
        raise RuntimeError("read-only dialog wrote under openspec/")
    result_doc = _read_result(result_path)
    if mode == "plan":
        _store_fragment(wr, result_doc)
    summary = str(result_doc.get("summary") or "")
    answer = str(
        result_doc.get("answer")
        or result_doc.get("cause")
        or result_doc.get("verdict")
        or ""
    )
    allocated = str(result_doc.get("epic_id") or "")
    draft_slug = str(result_doc.get("change_slug") or "")
    if summary:
        reply = f"{reply}\n{summary}"
    if mode == "apply":
        reply = f"{reply}\nApply stays on the spec board."
    elif allocated and allocated != eid:
        reply = f"{reply}\nAllocated {allocated}"
    card: dict[str, Any] = {"card_path": "", "posted": False}
    card_kind = _CARD_KIND.get(mode, "")
    if card_kind:
        verdict = "queued-on-spec-board" if mode == "apply" else (
            str(result_doc.get("verdict") or result_doc.get("status") or summary)
        )
        card = _deliver_card(
            run_dir=run_dir,
            kind=card_kind,
            epic_id=allocated or eid,
            change_slug=str(result_doc.get("change_slug") or slug),
            repo=repo_hint or base.name,
            workcell=_WORKCELL[mode],
            verdict=verdict,
            story_id=story_id,
            task_id=task_id,
        )
    if card.get("card_path") and not card.get("posted"):
        reply = f"{reply}\nElement card saved locally. Room post is waiting on Matrix admin credentials."
    return {
        "ok": True,
        "dialog_mode": mode,
        "tool_mode": tool_mode,
        "workcell": _WORKCELL[mode],
        "charged": False,
        "applied": False,
        "reply": reply,
        "answer": answer,
        "summary": summary,
        "change_path": change_rel,
        "epic_id": eid,
        "allocated_epic_id": allocated if allocated and allocated != eid else "",
        "allocated_change_slug": draft_slug if draft_slug and draft_slug != slug else "",
        "story_id": story_id.strip(),
        "task_id": task_id.strip(),
        "forge_run_id": forge_run_id,
        "request_path": str(request_path),
        "result_path": result_path or "",
        "card_path": str(card.get("card_path") or ""),
        "element_posted": bool(card.get("posted")),
    }


def _call_workcell(mode: str, request_path: Path, out_dir: Path) -> str:
    """Launch the mode's workcell when forge-workcells is installed. Apply stays on the spec board."""
    if mode == "apply":
        return ""
    try:
        if mode == "classify":
            from forge_workcells.workcells.classify_worker import run_classify_worker as run
        elif mode == "ask":
            from forge_workcells.workcells.ask_worker import run_ask_worker as run
        elif mode == "plan":
            from forge_workcells.workcells.plan_worker import run_plan_worker as run
        elif mode == "debug":
            from forge_workcells.workcells.debug_worker import run_debug_worker as run
        elif mode == "verify":
            from forge_workcells.workcells.verify_worker import run_verify_worker as run
        else:
            return ""
    except ImportError:
        return ""
    return str(run(request_path=request_path, out_dir=out_dir))


def accept_plan(
    workspace_root: Path,
    *,
    repo_hint: str,
    wbs_rel: str,
    epic_id: str,
    change_slug: str,
    actor: str = "operator",
) -> dict[str, Any]:
    """Explicit hub action. This is the step that may mark a draft ready for Charge."""
    wr = workspace_root.resolve()
    eid = epic_id.strip().upper()
    if not _EPIC_ID.fullmatch(eid):
        return {"ok": False, "error": "invalid_epic_id"}
    slug = (change_slug or "").strip()
    if not slug:
        return {"ok": False, "error": "change_slug_required"}
    base = _repo_base(wr, repo_hint)
    charge_path = base / "forge" / "charge.md"
    if not charge_path.is_file():
        return {"ok": False, "error": "charge_missing"}
    upsert_epic_on_charge(
        charge_path,
        epic_id=eid,
        change_slug=slug,
        status="planned",
        actor=actor,
        wbs_rel=wbs_rel,
    )
    inserted = _insert_wbs_fragment(wr, base, wbs_rel, eid)
    run_dir = wr / ".lenses-local" / "epic-hub-dialog" / eid.lower()
    run_dir.mkdir(parents=True, exist_ok=True)
    card = _deliver_card(
        run_dir=run_dir,
        kind="accept",
        epic_id=eid,
        change_slug=slug,
        repo=repo_hint or base.name,
        workcell="plan_worker",
        verdict="planned",
    )
    return {
        "ok": True,
        "charged": True,
        "status": "planned",
        "epic_id": eid,
        "change_slug": slug,
        "wbs_inserted": inserted,
        "card_path": str(card.get("card_path") or ""),
        "element_posted": bool(card.get("posted")),
        "reply": (
            f"Epic {eid} is planned."
            if card.get("posted")
            else f"Epic {eid} is planned. Element card saved locally. Room post is waiting on Matrix admin credentials."
        ),
    }
