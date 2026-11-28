"""Create one requirement: the next Epic in the highest milestone.

``create_requirement`` takes no lock. The mutation pipeline holds
``_decision_lock("create:" + repo)`` around the call.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from lenses.epic_spec_board import detect_execution_profile
from lenses.requirements.approvals import ActionRefused
from lenses.requirements.ledger import append_event, read_events
from lenses.requirements.revisions import revisions_for
from lenses.wbs_model import HEADING_RE, _milestone_key_from_heading

_TITLE = "A requirement needs a title of one line, up to 120 characters."
_OUTCOME = "A requirement needs an outcome of one line, up to 2000 characters."
_CRITERIA = (
    "A requirement needs 1 to 12 acceptance criteria, "
    "each one line of up to 300 characters."
)
_NOT_EPIC = (
    "This repository does not use the Epic execution profile, "
    "so a requirement cannot be added to it."
)
_EPIC_ID = re.compile(r"\bM(\d+)E(\d+)\b")
_EPIC_FILE = re.compile(r"^M\d+E\d+$")
_EVENTS = ".events.jsonl"


def create_requirement(
    workspace_root: Path,
    *,
    repo: str,
    body: dict[str, Any],
    actor: str,
    idempotency_key: str,
) -> tuple[str, bool]:
    """Insert the next Epic and append ``requirement.created``.

    The bool is true when this repository's ledger already held the key, in
    which case nothing is written.
    """
    root = Path(workspace_root)
    existing = _existing_key(root, repo, idempotency_key)
    if existing is not None:
        return existing, True
    title = _one_line(body.get("title"), 120)
    if title is None:
        raise ActionRefused(400, "invalid_title", _TITLE)
    outcome = _one_line(body.get("outcome"), 2000)
    if outcome is None:
        raise ActionRefused(400, "invalid_outcome", _OUTCOME)
    criteria = _criteria_lines(body.get("criteria"))
    if criteria is None:
        raise ActionRefused(400, "invalid_criteria", _CRITERIA)
    base = root / repo
    if not _is_epic(base):
        raise ActionRefused(409, "repository_not_epic", _NOT_EPIC)
    wbs_path = base / "docs" / "requirements" / "WBS.md"
    epic_id, updated = _insert(wbs_path.read_bytes(), root, repo, title, outcome, criteria)
    wbs_path.write_bytes(updated)
    revisions = revisions_for(wbs_path, epic_id, None)
    key = f"{repo}:{epic_id}"
    append_event(
        root,
        key,
        type="requirement.created",
        actor=actor,
        requirement_revision=revisions["requirement_revision"],
        plan_revision="",
        idempotency_key=idempotency_key,
        payload={"title": title, "outcome": outcome, "criteria": criteria},
    )
    return key, False


def _one_line(value: Any, limit: int) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    if not text or len(text) > limit or "\n" in text or "\r" in text:
        return None
    return text


def _criteria_lines(value: Any) -> list[str] | None:
    if not isinstance(value, list) or not 1 <= len(value) <= 12:
        return None
    lines: list[str] = []
    for item in value:
        line = _one_line(item, 300)
        if line is None:
            return None
        lines.append(line)
    return lines


def _is_epic(base: Path) -> bool:
    charge = base / "forge" / "charge.md"
    charge_md = charge.read_text(encoding="utf-8", errors="replace") if charge.is_file() else ""
    return detect_execution_profile(charge_md, base) == "epic"


def _existing_key(root: Path, repo: str, idempotency_key: str) -> str | None:
    if idempotency_key == "":
        return None
    directory = root / ".lenses-local" / "requirements" / repo
    if not directory.is_dir():
        return None
    for path in sorted(directory.glob(f"*{_EVENTS}")):
        epic_id = path.name[: -len(_EVENTS)]
        if _EPIC_FILE.fullmatch(epic_id) is None:
            continue
        for event in read_events(root, f"{repo}:{epic_id}"):
            if event.get("idempotency_key") == idempotency_key:
                found = event.get("key")
                if isinstance(found, str) and found:
                    return found
                return f"{repo}:{epic_id}"
    return None


def _ledger_highest(root: Path, repo: str, number: int) -> int:
    directory = root / ".lenses-local" / "requirements" / repo
    if not directory.is_dir():
        return 0
    highest = 0
    for path in directory.glob(f"*{_EVENTS}"):
        epic_id = path.name[: -len(_EVENTS)]
        if _EPIC_FILE.fullmatch(epic_id) is None:
            continue
        for event in read_events(root, f"{repo}:{epic_id}"):
            highest = max(highest, _highest_e(str(event.get("key") or ""), number))
        highest = max(highest, _highest_e(epic_id, number))
    return highest


def _highest_e(text: str, number: int) -> int:
    highest = 0
    for match in _EPIC_ID.finditer(text):
        if int(match.group(1)) == number:
            highest = max(highest, int(match.group(2)))
    return highest


def _line_spans(data: bytes) -> list[tuple[int, bytes]]:
    spans: list[tuple[int, bytes]] = []
    offset = 0
    while offset < len(data):
        newline = data.find(b"\n", offset)
        if newline == -1:
            spans.append((offset, data[offset:]))
            break
        spans.append((offset, data[offset:newline]))
        offset = newline + 1
    return spans


def _heading(raw: bytes) -> tuple[int, str] | None:
    match = HEADING_RE.match(raw.decode("utf-8", errors="replace").rstrip("\r"))
    if match is None:
        return None
    return len(match.group(1)), match.group(2).strip()


def _milestones(data: bytes) -> list[tuple[int, int, int]]:
    """``(number, heading level, byte offset)`` for each milestone heading."""
    found: list[tuple[int, int, int]] = []
    for start, raw in _line_spans(data):
        parsed = _heading(raw)
        if parsed is None:
            continue
        level, title = parsed
        key = _milestone_key_from_heading(title)
        if key is None:
            continue
        found.append((int(key[1:]), level, start))
    return found


def _milestone_end(data: bytes, level: int, start: int) -> int:
    for line_start, raw in _line_spans(data):
        if line_start <= start:
            continue
        parsed = _heading(raw)
        if parsed is None:
            continue
        line_level, title = parsed
        if _milestone_key_from_heading(title) is not None or line_level <= level:
            return line_start
    return len(data)


def _epic_level(data: bytes, milestone_level: int, start: int, end: int) -> int:
    for line_start, raw in _line_spans(data):
        if line_start <= start or line_start >= end:
            continue
        parsed = _heading(raw)
        if parsed is None:
            continue
        line_level, title = parsed
        if "epic:" in title.lower():
            return line_level
    return min(6, milestone_level + 2)


def _separator(data: bytes, pos: int) -> bytes:
    """Bytes that put a blank line before the inserted section."""
    if pos == 0:
        return b""
    if pos >= 2 and data[pos - 2 : pos] == b"\n\n":
        return b""
    if data[pos - 1 : pos] == b"\n":
        return b"\n"
    return b"\n\n"


def _block(
    level: int,
    epic_id: str,
    title: str,
    outcome: str,
    criteria: list[str],
    *,
    milestone: str | None,
) -> bytes:
    lines: list[str] = []
    if milestone is not None:
        lines.extend((milestone, ""))
    lines.extend(
        (
            f"{'#' * level} Epic: {epic_id} \u2014 {title}",
            "",
            f"Outcome: {outcome}",
            "",
            "Acceptance criteria:",
            "",
        )
    )
    lines.extend(f"- {item}" for item in criteria)
    return ("\n".join(lines) + "\n").encode("utf-8")


def _allocate(root: Path, repo: str, data: bytes, start: int, end: int, number: int) -> str:
    # Epics for one milestone can sit under a later heading. The id has to see them.
    del start, end
    text = data.decode("utf-8", errors="replace")
    highest = max(_highest_e(text, number), _ledger_highest(root, repo, number))
    return f"M{number}E{highest + 1}"


def _insert(
    data: bytes,
    root: Path,
    repo: str,
    title: str,
    outcome: str,
    criteria: list[str],
) -> tuple[str, bytes]:
    milestones = _milestones(data)
    if not milestones:
        epic_id = _allocate(root, repo, data, 0, len(data), 1)
        block = _block(4, epic_id, title, outcome, criteria, milestone="## Milestone M1")
        return epic_id, data + _separator(data, len(data)) + block
    number, level, start = max(milestones, key=lambda item: (item[0], item[2]))
    end = _milestone_end(data, level, start)
    epic_id = _allocate(root, repo, data, start, end, number)
    block = _block(
        _epic_level(data, level, start, end),
        epic_id,
        title,
        outcome,
        criteria,
        milestone=None,
    )
    return epic_id, data[:end] + _separator(data, end) + block + data[end:]
