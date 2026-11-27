"""Request a plan from the requirement, and approve the current plan.

There is no planner. The plan is the requirement's outcome and criteria,
written into the Epic's change folder. Approval records the decision and,
when the requirement is still in Ready, places the Epic on the charge.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from lenses.charge_mutate import upsert_epic_on_charge
from lenses.requirements.approvals import ActionRefused, approve_plan
from lenses.requirements.keys import split_key
from lenses.requirements.ledger import append_event
from lenses.requirements.revisions import revisions_for, wbs_epic_section

_MISSING_DETAIL = (
    "This action needs the requirement revision and the plan revision it was decided on."
)
_STALE_DETAIL = "The requirement or its plan changed since this page was loaded."
_NOT_WAITING = "This requirement is not waiting for a plan."
_CHANGE_EXISTS = "This requirement already has a change folder."
_CHARGE_MISSING = "This repository has no charge file."
_WIKI_ROW = "| docs/guide.md | none | no handbook side |"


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
