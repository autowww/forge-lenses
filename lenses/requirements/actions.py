"""Request a plan, approve it, assign an agent, request a fix, and refresh docs.

There is no planner. The plan is the requirement's outcome and criteria,
written into the Epic's change folder. Approval records the decision and,
when the requirement is still in Ready, places the Epic on the charge.
Assign writes one workcell request and starts it without waiting for the run.
A fix keeps the failed result and starts a repair run on the same charge row.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import threading
from pathlib import Path
from typing import Any

from lenses.charge_mutate import set_epic_charge_status, upsert_epic_on_charge
from lenses.epic_apply.runner import _find_workcells_cmd, epic_run_dir, run_epic_apply
from lenses.requirements.approvals import ActionRefused, approve_plan
from lenses.requirements.keys import split_key
from lenses.requirements.ledger import append_event, read_events
from lenses.requirements.revisions import revisions_for, wbs_epic_section

_MISSING_DETAIL = (
    "This action needs the requirement revision and the plan revision it was decided on."
)
_STALE_DETAIL = "The requirement or its plan changed since this page was loaded."
_NOT_WAITING = "This requirement is not waiting for a plan."
_NOT_READY = "This requirement is not ready for an agent."
_NOT_FIXABLE = "This requirement is not waiting for a fix."
_NOT_DOCS = "This requirement is not waiting for a documentation refresh."
_SCRIPT_MISSING = "The documentation refresh script is not on this machine."
_CHANGE_EXISTS = "This requirement already has a change folder."
_CHARGE_MISSING = "This repository has no charge file."
_WIKI_ROW = "| docs/guide.md | none | no handbook side |"
_RUN_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]*$")
_RUN_REQUEST = "workcell-request.json"
_RUN_RESULT = "workcell-result.json"


def link_run(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Stamp this requirement onto an existing run. Any state is allowed."""
    run_slug = body.get("run_slug")
    if not isinstance(run_slug, str) or _RUN_NAME.fullmatch(run_slug) is None:
        raise ActionRefused(400, "invalid_run", "Name the run with letters, digits and hyphens.")
    change_slug = str(record.get("change_slug") or "")
    if change_slug == "":
        raise ActionRefused(
            409,
            "requirement_has_no_change",
            "This requirement has no change to link a run to.",
        )
    root = Path(workspace_root)
    run_dir = epic_run_dir(root, run_slug)
    request_path = run_dir / _RUN_REQUEST
    if not request_path.is_file() and not (run_dir / _RUN_RESULT).is_file():
        raise ActionRefused(404, "run_not_found", "That run is not in this workspace.")
    own = epic_run_dir(root, change_slug)
    already = any(event.get("type") == "run.linked" for event in read_events(root, str(record["key"])))
    if (own / _RUN_REQUEST).is_file() or (own / _RUN_RESULT).is_file() or already:
        raise ActionRefused(409, "requirement_has_run", "This requirement already has a run.")
    request: dict[str, Any] = {}
    have_request = False
    if request_path.is_file():
        loaded = json.loads(request_path.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            request = loaded
            have_request = True
    launch = request.get("launch_pack")
    if not isinstance(launch, dict):
        launch = {}
    named_repo = launch.get("repo")
    if isinstance(named_repo, str) and named_repo != "" and named_repo != str(record["repo"]):
        raise ActionRefused(409, "run_repo_mismatch", "That run belongs to a different repository.")
    named_epic = launch.get("epic_id")
    if isinstance(named_epic, str) and named_epic != "" and named_epic != str(record["epic_id"]):
        raise ActionRefused(
            409,
            "run_already_linked",
            "That run is already linked to a different requirement.",
        )
    if have_request:
        pack = request.get("launch_pack")
        if not isinstance(pack, dict):
            pack = {}
            request["launch_pack"] = pack
        changed = False
        if "repo" not in pack or pack.get("repo") == "":
            pack["repo"] = str(record["repo"])
            changed = True
        if "epic_id" not in pack or pack.get("epic_id") == "":
            pack["epic_id"] = str(record["epic_id"])
            changed = True
        if changed:
            request_path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")
    raw_id = request.get("forge_run_id")
    append_event(
        root,
        str(record["key"]),
        type="run.linked",
        actor=actor,
        requirement_revision=str(record.get("requirement_revision") or ""),
        plan_revision=str(record.get("plan_revision") or ""),
        run_id=raw_id if isinstance(raw_id, str) else "",
        idempotency_key=idempotency_key,
        payload={"run_slug": run_slug},
    )


def record_element_event(workspace_root: Path, record: dict[str, Any], body: dict[str, Any], *, actor: str, idempotency_key: str) -> None:
    """Record that a reply was prepared or copied. Sending stays with Element."""
    kind = body.get("kind")
    event_type = {"prepared": "element.prepared", "copied": "element.copied"}.get(kind) if isinstance(kind, str) else None
    if event_type is None:
        raise ActionRefused(400, "invalid_element_event", "Lenses records only that a reply was prepared or copied. Sending and acknowledgement come from Element.")
    correlation_id = body.get("correlation_id")
    if not isinstance(correlation_id, str) or re.fullmatch(r"[^\n\r]{1,128}", correlation_id) is None:
        raise ActionRefused(400, "invalid_correlation", "The correlation id is one line of up to 128 characters.")
    run = record.get("run")
    if not isinstance(run, dict):
        raise ActionRefused(409, "no_run", "This requirement has no run to attach the reply to.")
    raw_id = run.get("run_id") if isinstance(run.get("run_id"), str) else ""
    append_event(workspace_root, str(record["key"]), type=event_type, actor=actor, requirement_revision=str(record.get("requirement_revision") or ""), plan_revision=str(record.get("plan_revision") or ""), run_id=raw_id, correlation_id=correlation_id, idempotency_key=idempotency_key, payload={})


def request_plan(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Write the change folder for a draft, or refuse without writing."""
    _require_revisions(
        record,
        body.get("requirement_revision"),
        body.get("plan_revision"),
    )
    _require_plan_request(record)
    change_dir, change_slug = _change_dir(workspace_root, record)
    if change_dir.exists():
        raise ActionRefused(409, "change_exists", _CHANGE_EXISTS)
    title, outcome, criteria = _plan_from_wbs(workspace_root, record)
    _write_change(change_dir, str(record["epic_id"]), title, outcome, criteria)
    revisions = revisions_for(
        Path(workspace_root) / str(record["wbs_rel"]),
        str(record["epic_id"]),
        change_dir,
    )
    append_event(
        workspace_root,
        str(record["key"]),
        type="plan.requested",
        actor=actor,
        requirement_revision=revisions["requirement_revision"],
        plan_revision=revisions["plan_revision"],
        idempotency_key=idempotency_key,
        payload={"change_slug": change_slug},
    )


def approve_current_plan(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Approve the plan. A Ready requirement is placed on the charge as planned."""
    requirement_revision = body.get("requirement_revision")
    plan_revision = body.get("plan_revision")
    _require_revisions(record, requirement_revision, plan_revision)
    charge = Path(workspace_root) / str(record["repo"]) / "forge" / "charge.md"
    column = str(record.get("column") or "")
    if column == "ready" and not charge.is_file():
        raise ActionRefused(409, "charge_missing", _CHARGE_MISSING)
    approve_plan(
        workspace_root,
        record,
        requirement_revision=requirement_revision,
        plan_revision=plan_revision,
        actor=actor,
        idempotency_key=idempotency_key,
    )
    if column != "ready":
        return
    upsert_epic_on_charge(
        charge,
        epic_id=str(record["epic_id"]),
        change_slug=str(record["change_slug"]),
        status="planned",
        actor=actor,
        wbs_rel=str(record["wbs_rel"]),
    )


# One invoke at a time. The route does not hold this lock: the thread takes it after returning.
_INVOKE_LOCK = threading.Lock()


def assign_agent(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Record one pending run and start it. The route returns before the CLI finishes."""
    _require_revisions(
        record,
        body.get("requirement_revision"),
        body.get("plan_revision"),
    )
    _require_assign(record)
    change_slug = str(record["change_slug"])
    repo = str(record["repo"])
    change_dir = Path(workspace_root) / repo / "openspec" / "changes" / change_slug
    run_epic_apply(
        Path(workspace_root),
        repo_hint=repo,
        wbs_rel=str(record["wbs_rel"]),
        epic_id=str(record["epic_id"]),
        change_slug=change_slug,
        openspec_dir=change_dir,
        spec_excerpt=str(record.get("spec_excerpt") or ""),
        invoke_workcell=False,
    )
    run_id = f"run-{change_slug}-1"
    request_path = epic_run_dir(Path(workspace_root), change_slug) / "workcell-request.json"
    request = json.loads(request_path.read_text(encoding="utf-8"))
    request["forge_run_id"] = run_id
    request_path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")
    set_epic_charge_status(
        Path(workspace_root) / repo / "forge" / "charge.md",
        str(record["epic_id"]),
        "in progress",
    )
    append_event(
        workspace_root,
        str(record["key"]),
        type="run.assigned",
        actor=actor,
        requirement_revision=str(record["requirement_revision"]),
        plan_revision=str(record["plan_revision"]),
        run_id=run_id,
        idempotency_key=idempotency_key,
        payload={"change_slug": change_slug},
    )
    start_workcell(workspace_root, change_slug)


def request_fix(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Keep a failed result and start a repair run. The charge row stays as it is."""
    _require_revisions(
        record,
        body.get("requirement_revision"),
        body.get("plan_revision"),
    )
    _require_fix(record)
    change_slug = str(record["change_slug"])
    repo = str(record["repo"])
    run = record.get("run")
    repair_of = str(run.get("run_id") or "") if isinstance(run, dict) else ""
    run_dir = epic_run_dir(Path(workspace_root), change_slug)
    result_path = run_dir / "workcell-result.json"
    if result_path.is_file():
        result_path.replace(run_dir / "workcell-result.prev.json")
    change_dir = Path(workspace_root) / repo / "openspec" / "changes" / change_slug
    run_epic_apply(
        Path(workspace_root),
        repo_hint=repo,
        wbs_rel=str(record["wbs_rel"]),
        epic_id=str(record["epic_id"]),
        change_slug=change_slug,
        openspec_dir=change_dir,
        spec_excerpt=str(record.get("spec_excerpt") or ""),
        invoke_workcell=False,
        repair_of=repair_of,
    )
    run_id = f"run-{change_slug}-2"
    request_path = run_dir / "workcell-request.json"
    request = json.loads(request_path.read_text(encoding="utf-8"))
    request["forge_run_id"] = run_id
    request_path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")
    append_event(
        workspace_root,
        str(record["key"]),
        type="fix.requested",
        actor=actor,
        requirement_revision=str(record["requirement_revision"]),
        plan_revision=str(record["plan_revision"]),
        run_id=run_id,
        correlation_id=run_id,
        idempotency_key=idempotency_key,
        payload={"repair_of": repair_of, "change_slug": change_slug},
    )
    start_workcell(workspace_root, change_slug)


def start_workcell(workspace_root: Path, change_slug: str) -> None:
    """Start a daemon thread that invokes the written request, then return."""
    threading.Thread(
        target=invoke_written_request,
        args=(Path(workspace_root), change_slug),
        daemon=True,
    ).start()


def request_docs_refresh(
    workspace_root: Path,
    record: dict[str, Any],
    body: dict[str, Any],
    *,
    actor: str,
    idempotency_key: str,
) -> None:
    """Record a documentation refresh and start it. The route returns while it runs."""
    _require_revisions(
        record,
        body.get("requirement_revision"),
        body.get("plan_revision"),
    )
    _require_docs_refresh(record)
    if refresh_script_path(workspace_root) is None:
        raise ActionRefused(409, "refresh_script_missing", _SCRIPT_MISSING)
    change_slug = str(record["change_slug"])
    append_event(
        workspace_root,
        str(record["key"]),
        type="docs.refresh_requested",
        actor=actor,
        requirement_revision=str(record["requirement_revision"]),
        plan_revision=str(record["plan_revision"]),
        idempotency_key=idempotency_key,
        payload={"change_slug": change_slug, "shells": _checked_shells(record)},
    )
    start_docs_refresh(
        workspace_root,
        str(record["repo"]),
        str(record["wbs_rel"]),
        str(record["epic_id"]),
        change_slug,
    )


def refresh_script_path(workspace_root: Path) -> Path | None:
    """The first ``refresh-dual-wiki.sh`` that is a file, or ``None``.

    The same three places ``run_dual_wiki_refresh`` checks, in the same order.
    This file sits one package deeper than ``epic_spec_board.py``, so the
    repository script is ``parents[2]`` rather than ``parent.parent``.
    """
    wr = Path(workspace_root).resolve()
    script = wr / "scripts" / "refresh-dual-wiki.sh"
    if script.is_file():
        return script
    repo_script = Path(__file__).resolve().parents[2] / "scripts" / "refresh-dual-wiki.sh"
    if repo_script.is_file():
        return repo_script
    alt = Path.home() / "Code" / "scripts" / "refresh-dual-wiki.sh"
    if alt.is_file():
        return alt
    return None


def start_docs_refresh(
    workspace_root: Path,
    repo: str,
    wbs_rel: str,
    epic_id: str,
    change_slug: str,
) -> None:
    """Start a daemon thread that refreshes the handbooks, then return."""

    def _run() -> None:
        try:
            from lenses.epic_spec_board import run_dual_wiki_refresh

            run_dual_wiki_refresh(
                Path(workspace_root),
                repo_hint=repo,
                wbs_rel=wbs_rel,
                epic_id=epic_id,
                change_slug=change_slug,
            )
        except Exception:
            return

    threading.Thread(target=_run, daemon=True).start()


def invoke_written_request(workspace_root: Path, change_slug: str) -> None:
    """Run the request already on disk and copy its result into the run directory.

    Does not rewrite ``workcell-request.json``. A missing CLI leaves that file in place
    and raises nothing.
    """
    with _INVOKE_LOCK:
        try:
            _invoke_written_request(Path(workspace_root), change_slug)
        except Exception:
            return


def _invoke_written_request(workspace_root: Path, change_slug: str) -> None:
    run_dir = epic_run_dir(workspace_root, change_slug)
    req_path = run_dir / "workcell-request.json"
    if not req_path.is_file():
        return
    found = _workcell_command(workspace_root)
    if found is None:
        return
    wc_root, wc_argv, env = found
    request = json.loads(req_path.read_text(encoding="utf-8"))
    if not isinstance(request, dict):
        return
    out_dir = run_dir / "workcell-out"
    out_dir.mkdir(parents=True, exist_ok=True)
    workcell_name = str(request.get("workcell") or "cursor_cli")
    cmd = wc_argv + [
        "run",
        "--workcell",
        workcell_name,
        "--request",
        str(req_path),
        "--out-dir",
        str(out_dir),
    ]
    subprocess.run(
        cmd,
        cwd=str(wc_root),
        env=env,
        capture_output=True,
        text=True,
        timeout=3600,
        check=False,
    )
    _copy_workcell_result(out_dir, run_dir)


def _workcell_command(workspace_root: Path) -> tuple[Path, list[str], dict[str, str]] | None:
    """The same CLI ``run_epic_apply`` would run, or ``None`` when it is not installed."""
    wc_root, wc_argv, env = _find_workcells_cmd(workspace_root)
    if not wc_root or not wc_argv or not wc_argv[0]:
        return None
    executable = wc_argv[0]
    present = Path(executable).exists() or executable == sys.executable
    if not present and not (wc_root / "src" / "forge_workcells").is_dir():
        return None
    return wc_root, wc_argv, env


def _copy_workcell_result(out_dir: Path, run_dir: Path) -> None:
    result_path = out_dir / "workcell-result.json"
    if not result_path.is_file():
        alt = out_dir / "result.json"
        if alt.is_file():
            result_path = alt
    if not result_path.is_file():
        return
    parsed = json.loads(result_path.read_text(encoding="utf-8"))
    if not isinstance(parsed, dict):
        return
    (run_dir / "workcell-result.json").write_text(
        json.dumps(parsed, indent=2) + "\n",
        encoding="utf-8",
    )


def refuse_empty_change_folder(workspace_root: Path, key: str) -> ActionRefused | None:
    """Refuse when the change folder exists but has no proposal.

    The hub reads ``proposal.md`` for every matched change. An empty folder
    would raise before this route could answer ``change_exists``.
    """
    repo, epic_id = split_key(key)
    folder = Path(workspace_root) / repo / "openspec" / "changes" / f"epic-{epic_id.lower()}"
    if folder.is_dir() and not (folder / "proposal.md").is_file():
        return ActionRefused(409, "change_exists", _CHANGE_EXISTS)
    return None


def _require_revisions(
    record: dict[str, Any],
    requirement_revision: Any,
    plan_revision: Any,
) -> None:
    """Refuse a missing revision, then one that differs from the record.

    A draft has no change folder, so its plan revision is the empty string.
    That empty string is the revision the page was decided on.
    """
    if not isinstance(requirement_revision, str) or requirement_revision == "":
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)
    if not isinstance(plan_revision, str):
        raise ActionRefused(400, "missing_revision", _MISSING_DETAIL)
    if (
        requirement_revision != record["requirement_revision"]
        or plan_revision != record["plan_revision"]
    ):
        raise ActionRefused(
            409,
            "stale_revision",
            _STALE_DETAIL,
            {
                "current": {
                    "requirement_revision": record["requirement_revision"],
                    "plan_revision": record["plan_revision"],
                }
            },
        )


def _require_plan_request(record: dict[str, Any]) -> None:
    action = record["next_action"]
    if action["id"] == "plan.request" and action["enabled"] is True:
        return
    reason = action["blocked_reason"]
    detail = reason if isinstance(reason, str) and reason != "" else _NOT_WAITING
    raise ActionRefused(409, "action_not_available", detail, {"next_action": action})


def _require_assign(record: dict[str, Any]) -> None:
    action = record["next_action"]
    if action["id"] == "assign" and action["enabled"] is True:
        return
    reason = action["blocked_reason"]
    detail = reason if isinstance(reason, str) and reason != "" else _NOT_READY
    raise ActionRefused(409, "action_not_available", detail, {"next_action": action})


def _require_fix(record: dict[str, Any]) -> None:
    action = record["next_action"]
    if action["id"] == "fix" and action["enabled"] is True:
        return
    reason = action["blocked_reason"]
    detail = reason if isinstance(reason, str) and reason != "" else _NOT_FIXABLE
    raise ActionRefused(409, "action_not_available", detail, {"next_action": action})


def _require_docs_refresh(record: dict[str, Any]) -> None:
    action = record["next_action"]
    if action["id"] == "docs.refresh" and action["enabled"] is True:
        return
    reason = action["blocked_reason"]
    detail = reason if isinstance(reason, str) and reason != "" else _NOT_DOCS
    raise ActionRefused(409, "action_not_available", detail, {"next_action": action})


def _checked_shells(record: dict[str, Any]) -> list[str]:
    """Handbook shells on the record that were actually checked, in that order."""
    dual = record.get("dual_wiki")
    sides = dual.get("sides") if isinstance(dual, dict) else None
    if not isinstance(sides, list):
        return []
    shells: list[str] = []
    for side in sides:
        if not isinstance(side, dict):
            continue
        shell = side.get("handbook_shell")
        if isinstance(shell, str) and shell != "none":
            shells.append(shell)
    return shells


def _change_dir(workspace_root: Path, record: dict[str, Any]) -> tuple[Path, str]:
    slug = f"epic-{str(record['epic_id']).lower()}"
    folder = Path(workspace_root) / str(record["repo"]) / "openspec" / "changes" / slug
    return folder, slug


def _plan_from_wbs(
    workspace_root: Path,
    record: dict[str, Any],
) -> tuple[str, str, list[str]]:
    wbs_path = Path(workspace_root) / str(record["wbs_rel"])
    section = wbs_epic_section(wbs_path.read_text(encoding="utf-8"), str(record["epic_id"]))
    outcome = ""
    for line in section.split("\n"):
        if line.startswith("Outcome: "):
            outcome = line[len("Outcome: ") :]
            break
    criteria = _criteria(section)
    if not criteria:
        criteria = [outcome]
    return str(record.get("title") or record["epic_id"]), outcome, criteria


def _criteria(section: str) -> list[str]:
    found: list[str] = []
    capturing = False
    for line in section.split("\n"):
        if line.strip() == "Acceptance criteria:":
            capturing = True
            continue
        if not capturing:
            continue
        if line.startswith("- "):
            found.append(line[2:].strip())
            continue
        if line.strip() == "":
            continue
        break
    return found


def _write_change(
    change_dir: Path,
    epic_id: str,
    title: str,
    outcome: str,
    criteria: list[str],
) -> None:
    change_dir.mkdir(parents=True)
    (change_dir / "proposal.md").write_text(
        _proposal(epic_id, title, outcome, criteria),
        encoding="utf-8",
    )
    spec_dir = change_dir / "specs" / "capability"
    spec_dir.mkdir(parents=True)
    (spec_dir / "spec.md").write_text(_spec(criteria), encoding="utf-8")
    (change_dir / "tasks.md").write_text(_tasks(criteria), encoding="utf-8")


def _proposal(epic_id: str, title: str, outcome: str, criteria: list[str]) -> str:
    lines = [
        f"# {title}",
        "",
        "## WBS Epic ID",
        "",
        epic_id,
        "",
        "## Why",
        "",
        outcome,
        "",
        "## Acceptance criteria",
        "",
    ]
    lines.extend(f"- {item}" for item in criteria)
    lines.extend(
        [
            "",
            "## Dual wiki",
            "",
            "| in-repo path | handbook shell | notes |",
            "|---|---|---|",
            _WIKI_ROW,
            "",
        ]
    )
    return "\n".join(lines)


def _spec(criteria: list[str]) -> str:
    lines = ["## ADDED Requirements", ""]
    for criterion in criteria:
        lines.extend(
            [
                f"### Requirement: {criterion}",
                "",
                f"The system SHALL {criterion}",
                "",
                "#### Scenario: The criterion is met",
                "",
                "- **WHEN** an operator uses the capability",
                f"- **THEN** {criterion}",
                "",
            ]
        )
    return "\n".join(lines)


def _tasks(criteria: list[str]) -> str:
    lines = ["## 1. Implementation", ""]
    for index, criterion in enumerate(criteria, start=1):
        lines.append(f"- [ ] 1.{index} {criterion}")
    lines.append("")
    return "\n".join(lines)
