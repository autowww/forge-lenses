"""Parser for the milestone-to-task requirements board."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy" / "user-gateway"))

import breakdown_board as bb

SAMPLE = """
### Milestone: M9 — One place that trains and publishes models

#### Epic: M9E1 — The model list shows what exists now

| Story ID | Story | Acceptance criteria (summary) | Quality | Decision |
|----------|-------|------------------------------|---------|----------|
| **M9E1S1** | The list matches the models that exist | Pending review. | spoken | pending |

| Task ID | Task | Story |
|---------|------|-------|
| **M9E1S1T1** | Reload shows the current models | M9E1S1 |
"""


def test_parse_wbs_links_milestone_epic_story_and_task() -> None:
    board = bb.parse_wbs(SAMPLE)
    assert board["milestones"][0]["id"] == "M9"
    assert board["epics"][0]["id"] == "M9E1"
    assert board["epics"][0]["milestone"] == "M9"
    assert board["stories"][0]["id"] == "M9E1S1"
    assert board["stories"][0]["quality"] == "spoken"
    assert board["tasks"][0]["story"] == "M9E1S1"
    assert board["tasks"][0]["title"] == "Reload shows the current models"


def test_forge_mlx_file_has_stories_and_no_tasks() -> None:
    path = Path(__file__).resolve().parents[2] / "forge-mlx" / "docs" / "requirements" / "WBS.md"
    board = bb.parse_wbs(path.read_text(encoding="utf-8"))
    assert len(board["milestones"]) == 1
    assert len(board["epics"]) == 5
    assert len(board["stories"]) == 10
    assert board["tasks"] == []
