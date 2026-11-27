"""Content revisions for an Epic's requirement and its OpenSpec plan.

A revision changes only when the bytes it covers change. Line endings are
normalised to ``\\n`` before hashing, and each part is length-framed so two
different inputs cannot collide by concatenation.

One exception: in the change folder's root ``tasks.md``, a ticked checkbox
hashes as an unticked one. The agent ticks tasks while it builds, and that is
progress, not a change of the plan.
"""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

from lenses.wbs_model import HEADING_RE

REVISION_LENGTH = 16

_PLAN_ROOT_FILES = ("design.md", "tasks.md")

# A checkbox at the start of a line: indent, list marker, whitespace, then the box.
_TASK_TICK = re.compile(
    rb"^([ \t]*(?:[-*+]|\d+[.)])[ \t]+)\[[xX]\](?=[ \t]|$)",
    re.MULTILINE,
)


def _normalize_text(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _normalize_bytes(data: bytes) -> bytes:
    return data.replace(b"\r\n", b"\n").replace(b"\r", b"\n")


def _untick_tasks(data: bytes) -> bytes:
    """Return normalised tasks.md bytes with ticked checkboxes written as unticked."""
    return _TASK_TICK.sub(rb"\1[ ]", data)


def _epic_heading(title: str, epic_id: str, level: int) -> bool:
    if level > 4 or "epic:" not in title.lower():
        return False
    return re.search(rf"\b{re.escape(epic_id)}\b", title, re.IGNORECASE) is not None


def wbs_epic_section(wbs_text: str, epic_id: str) -> str:
    """Epic section from its heading through the line before the next peer heading."""
    lines = _normalize_text(wbs_text).split("\n")
    start: int | None = None
    start_level = 0
    for index, line in enumerate(lines):
        match = HEADING_RE.match(line)
        if match is None:
            continue
        level = len(match.group(1))
        if _epic_heading(match.group(2).strip(), epic_id, level):
            start = index
            start_level = level
            break
    if start is None:
        return ""
    end = len(lines)
    for index in range(start + 1, len(lines)):
        match = HEADING_RE.match(lines[index])
        if match is not None and len(match.group(1)) <= start_level:
            end = index
            break
    return "\n".join(lines[start:end]).rstrip()


def _feed(hasher: hashlib._Hash, label: str, data: bytes) -> None:
    hasher.update(label.encode("utf-8"))
    hasher.update(b"\0")
    hasher.update(str(len(data)).encode("ascii"))
    hasher.update(b"\0")
    hasher.update(data)


def _revision(parts: list[tuple[str, bytes]]) -> str:
    hasher = hashlib.sha256()
    for label, data in parts:
        _feed(hasher, label, data)
    return hasher.hexdigest()[:REVISION_LENGTH]


def requirement_revision(
    wbs_text: str,
    epic_id: str,
    proposal: bytes | None = None,
) -> str:
    """Hash of the Epic section plus proposal.md bytes when a proposal is present."""
    section = wbs_epic_section(wbs_text, epic_id)
    if section == "":
        return ""
    parts: list[tuple[str, bytes]] = [("wbs", section.encode("utf-8"))]
    if proposal is not None:
        parts.append(("proposal", _normalize_bytes(proposal)))
    return _revision(parts)


def _plan_parts(change_dir: Path) -> list[tuple[str, bytes]]:
    parts: list[tuple[str, bytes]] = []
    specs = change_dir / "specs"
    if specs.is_dir():
        for path in specs.rglob("*"):
            if path.is_file():
                relative = path.relative_to(change_dir).as_posix()
                parts.append((relative, _normalize_bytes(path.read_bytes())))
    for name in _PLAN_ROOT_FILES:
        path = change_dir / name
        if path.is_file():
            data = _normalize_bytes(path.read_bytes())
            if name == "tasks.md":
                data = _untick_tasks(data)
            parts.append((name, data))
    parts.sort(key=lambda item: item[0])
    return parts


def plan_revision(change_dir: Path | None) -> str:
    """Hash of specs/, tasks.md, and design.md. Empty when none of those exist."""
    if change_dir is None or not change_dir.is_dir():
        return ""
    parts = _plan_parts(change_dir)
    if not parts:
        return ""
    return _revision(parts)


def _proposal_bytes(change_dir: Path | None) -> bytes | None:
    if change_dir is None:
        return None
    proposal = change_dir / "proposal.md"
    if not proposal.is_file():
        return None
    return proposal.read_bytes()


def revisions_for(
    wbs_path: Path,
    epic_id: str,
    change_dir: Path | None,
) -> dict[str, str]:
    """Read the WBS and change folder and return both revision strings."""
    if not wbs_path.is_file():
        return {"requirement_revision": "", "plan_revision": ""}
    wbs_text = wbs_path.read_text(encoding="utf-8")
    return {
        "requirement_revision": requirement_revision(
            wbs_text, epic_id, _proposal_bytes(change_dir)
        ),
        "plan_revision": plan_revision(change_dir),
    }
