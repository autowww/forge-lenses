"""Stable requirement and plan revision hashes from files on disk."""

from __future__ import annotations

import re
from pathlib import Path

from lenses.requirements.revisions import (
    REVISION_LENGTH,
    plan_revision,
    requirement_revision,
    revisions_for,
    wbs_epic_section,
)

BOUNDED_WBS = """#### Epic: M1E1 — First

| ID | Story |
| --- | --- |
| M1E1S1 | Write the section |

##### Notes

Keep the notes.

#### Epic: M1E2 — Second

Second body.
"""

WHOLE_ID_WBS = """#### Epic: M1E1 — First

First story body.

#### Epic: M1E10 — Tenth

Tenth body.
"""


def test_section_is_bounded_by_next_heading_of_same_or_higher_level() -> None:
    section = wbs_epic_section(BOUNDED_WBS, "M1E1")
    assert section.startswith("#### Epic: M1E1 — First")
    assert "M1E1S1" in section
    assert "##### Notes" in section
    assert "Keep the notes." in section
    assert "M1E2" not in section
    assert "Second body." not in section

    higher = "#### Epic: M1E1 — First\n\nBody.\n\n### Theme\n\nLater.\n"
    bounded = wbs_epic_section(higher, "M1E1")
    assert "Body." in bounded
    assert "### Theme" not in bounded
    assert "Later." not in bounded


def test_section_whole_id_match() -> None:
    first = wbs_epic_section(WHOLE_ID_WBS, "M1E1")
    second = wbs_epic_section(WHOLE_ID_WBS, "m1e10")
    assert first.startswith("#### Epic: M1E1 — First")
    assert "First story body." in first
    assert "M1E10" not in first
    assert "Tenth body." not in first
    assert second.startswith("#### Epic: M1E10 — Tenth")
    assert "Tenth body." in second
    assert "First story body." not in second


def test_unknown_epic_gives_empty_section_and_revision() -> None:
    text = "#### Epic: M1E1 — First\n\nBody.\n"
    assert wbs_epic_section(text, "M9E9") == ""
    assert requirement_revision(text, "M9E9") == ""
    assert requirement_revision(text, "M9E9", b"still unused") == ""


def test_requirement_revision_format() -> None:
    revision = requirement_revision(WHOLE_ID_WBS, "M1E1")
    assert REVISION_LENGTH == 16
    assert len(revision) == REVISION_LENGTH
    assert re.fullmatch(r"[0-9a-f]{16}", revision)


def test_requirement_revision_changes_with_section_text() -> None:
    original = (
        "#### Epic: M1E1 — First\n\nAlpha line.\n\n#### Epic: M1E2 — Second\n\nOther.\n"
    )
    edited = original.replace("Alpha line.", "Beta line.")
    assert requirement_revision(original, "M1E1") != requirement_revision(edited, "M1E1")


def test_requirement_revision_ignores_other_epics() -> None:
    original = (
        "#### Epic: M1E1 — First\n\nStable line.\n\n#### Epic: M1E2 — Second\n\nOld line.\n"
    )
    edited = original.replace("Old line.", "New line.")
    assert requirement_revision(original, "M1E1") == requirement_revision(edited, "M1E1")
    assert requirement_revision(original, "M1E2") != requirement_revision(edited, "M1E2")


def test_requirement_revision_changes_with_proposal() -> None:
    text = "#### Epic: M1E1 — First\n\nBody.\n"
    none_proposal = requirement_revision(text, "M1E1", None)
    proposal_a = requirement_revision(text, "M1E1", b"a")
    proposal_b = requirement_revision(text, "M1E1", b"b")
    assert len({none_proposal, proposal_a, proposal_b}) == 3


def test_line_endings_do_not_change_revisions(tmp_path: Path) -> None:
    lf = "#### Epic: M1E1 — First\n\nBody line.\n"
    crlf = lf.replace("\n", "\r\n")
    proposal_lf = b"line one\nline two\n"
    proposal_crlf = proposal_lf.replace(b"\n", b"\r\n")
    assert requirement_revision(lf, "M1E1", proposal_lf) == requirement_revision(
        crlf, "M1E1", proposal_crlf
    )

    for directory, payload in (
        (tmp_path / "lf", b"# spec\n"),
        (tmp_path / "crlf", b"# spec\r\n"),
    ):
        spec = directory / "specs" / "cap" / "spec.md"
        spec.parent.mkdir(parents=True)
        spec.write_bytes(payload)
    assert plan_revision(tmp_path / "lf") == plan_revision(tmp_path / "crlf")
    assert plan_revision(tmp_path / "lf") != ""


def test_plan_revision_empty_without_plan_files(tmp_path: Path) -> None:
    assert plan_revision(None) == ""
    assert plan_revision(tmp_path / "missing") == ""
    only_proposal = tmp_path / "only-proposal"
    only_proposal.mkdir()
    (only_proposal / "proposal.md").write_text("only proposal\n", encoding="utf-8")
    assert plan_revision(only_proposal) == ""


def test_plan_revision_covers_specs_tasks_and_design(tmp_path: Path) -> None:
    change = tmp_path / "change"
    spec = change / "specs" / "cap" / "spec.md"
    spec.parent.mkdir(parents=True)
    spec.write_text("spec-v1\n", encoding="utf-8")
    proposal = change / "proposal.md"
    proposal.write_text("proposal-v1\n", encoding="utf-8")
    with_spec = plan_revision(change)
    assert with_spec != ""

    spec.write_text("spec-v2\n", encoding="utf-8")
    changed_spec = plan_revision(change)
    assert changed_spec != with_spec

    (change / "tasks.md").write_text("tasks\n", encoding="utf-8")
    with_tasks = plan_revision(change)
    assert with_tasks != changed_spec

    (change / "design.md").write_text("design\n", encoding="utf-8")
    with_design = plan_revision(change)
    assert with_design != with_tasks

    proposal.write_text("proposal-v2\n", encoding="utf-8")
    assert plan_revision(change) == with_design


def test_plan_revision_depends_on_paths(tmp_path: Path) -> None:
    same = b"same bytes\n"
    for folder, spec_dir in ((tmp_path / "a", "a"), (tmp_path / "b", "b")):
        spec = folder / "specs" / spec_dir / "spec.md"
        spec.parent.mkdir(parents=True)
        spec.write_bytes(same)
    assert plan_revision(tmp_path / "a") != plan_revision(tmp_path / "b")


def test_plan_revision_is_order_independent(tmp_path: Path) -> None:
    for root, order in (
        (tmp_path / "first", ("a", "b")),
        (tmp_path / "second", ("b", "a")),
    ):
        for name in order:
            spec = root / "specs" / name / "spec.md"
            spec.parent.mkdir(parents=True)
            spec.write_text(f"body-{name}\n", encoding="utf-8")
    assert plan_revision(tmp_path / "first") == plan_revision(tmp_path / "second")
    assert plan_revision(tmp_path / "first") != ""


def test_framing_prevents_concatenation_collisions() -> None:
    wbs_x = "#### Epic: M1E1 — Bound\nX"
    wbs_xy = "#### Epic: M1E1 — Bound\nXY"
    section_x = wbs_epic_section(wbs_x, "M1E1")
    section_xy = wbs_epic_section(wbs_xy, "M1E1")
    assert section_x.encode("utf-8") + b"YZ" == section_xy.encode("utf-8") + b"Z"
    left = requirement_revision(wbs_x, "M1E1", b"YZ")
    right = requirement_revision(wbs_xy, "M1E1", b"Z")
    assert left != right
    assert left != ""
    assert right != ""


def test_revisions_for_reads_files(tmp_path: Path) -> None:
    wbs_path = tmp_path / "WBS.md"
    wbs_path.write_text("#### Epic: M1E1 — First\n\nBody.\n", encoding="utf-8")
    change = tmp_path / "openspec" / "changes" / "epic-m1e1"
    (change / "specs" / "cap").mkdir(parents=True)
    (change / "proposal.md").write_bytes(b"proposal body\n")
    (change / "specs" / "cap" / "spec.md").write_text("# cap\n", encoding="utf-8")
    (change / "tasks.md").write_text("- [ ] task\n", encoding="utf-8")
    (change / "design.md").write_text("# design\n", encoding="utf-8")

    text = wbs_path.read_text(encoding="utf-8")
    proposal = (change / "proposal.md").read_bytes()
    assert revisions_for(wbs_path, "M1E1", change) == {
        "requirement_revision": requirement_revision(text, "M1E1", proposal),
        "plan_revision": plan_revision(change),
    }

    missing = tmp_path / "no-such-wbs.md"
    assert revisions_for(missing, "M1E1", change) == {
        "requirement_revision": "",
        "plan_revision": "",
    }


def _plan(tmp_path: Path, tasks: str, *, name: str = "change") -> str:
    change = tmp_path / name
    change.mkdir()
    (change / "tasks.md").write_text(tasks, encoding="utf-8")
    return plan_revision(change)


def test_ticking_a_task_does_not_change_the_plan_revision(tmp_path: Path) -> None:
    unticked = "- [ ] 1.1 Add the route\n- [ ] 1.2 Test it\n"
    ticked = "- [x] 1.1 Add the route\n- [ ] 1.2 Test it\n"
    assert _plan(tmp_path, unticked, name="unticked") == _plan(
        tmp_path, ticked, name="ticked"
    )


def test_an_upper_case_tick_is_the_same(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [X] 1.1 Add the route\n", name="ticked") == _plan(
        tmp_path, "- [ ] 1.1 Add the route\n", name="unticked"
    )


def test_every_list_marker_is_a_checkbox(tmp_path: Path) -> None:
    for index, marker in enumerate(("-", "*", "+", "1.", "2)")):
        unticked = f"{marker} [ ] Task\n"
        ticked = f"{marker} [x] Task\n"
        assert _plan(tmp_path, unticked, name=f"unticked-{index}") == _plan(
            tmp_path, ticked, name=f"ticked-{index}"
        )


def test_an_indented_checkbox_is_a_checkbox(tmp_path: Path) -> None:
    for index, indent in enumerate(("  ", "\t")):
        assert _plan(tmp_path, f"{indent}- [x] Task\n", name=f"ticked-{index}") == _plan(
            tmp_path, f"{indent}- [ ] Task\n", name=f"unticked-{index}"
        )


def test_a_checkbox_at_the_end_of_a_line_is_a_checkbox(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [x]\n", name="ticked") == _plan(
        tmp_path, "- [ ]\n", name="unticked"
    )


def test_rewording_a_task_changes_the_plan_revision(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [ ] Add the route\n", name="original") != _plan(
        tmp_path, "- [ ] Add the handler\n", name="reworded"
    )


def test_adding_a_task_changes_the_plan_revision(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [ ] Add the route\n", name="original") != _plan(
        tmp_path, "- [ ] Add the route\n- [ ] Test it\n", name="added"
    )


def test_reordering_tasks_changes_the_plan_revision(tmp_path: Path) -> None:
    assert _plan(
        tmp_path, "- [ ] Add the route\n- [ ] Test it\n", name="original"
    ) != _plan(tmp_path, "- [ ] Test it\n- [ ] Add the route\n", name="reordered")


def test_text_that_looks_like_a_tick_inside_a_line_is_kept(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [ ] Write [x] in the cell\n", name="cell-x") != _plan(
        tmp_path, "- [ ] Write [ ] in the cell\n", name="cell-blank"
    )
    assert _plan(tmp_path, "Note [x] here\n", name="note-x") != _plan(
        tmp_path, "Note [ ] here\n", name="note-blank"
    )
    assert _plan(tmp_path, "- [x]done\n", name="nospace-x") != _plan(
        tmp_path, "- [ ]done\n", name="nospace-blank"
    )


def test_the_rule_is_for_the_root_tasks_file_only(tmp_path: Path) -> None:
    for name, body in (
        ("specs-ticked", "- [x] Task\n"),
        ("specs-unticked", "- [ ] Task\n"),
    ):
        path = tmp_path / name / "specs" / "api" / "tasks.md"
        path.parent.mkdir(parents=True)
        path.write_text(body, encoding="utf-8")
    assert plan_revision(tmp_path / "specs-ticked") != plan_revision(
        tmp_path / "specs-unticked"
    )

    for name, body in (
        ("design-ticked", "- [x] Task\n"),
        ("design-unticked", "- [ ] Task\n"),
    ):
        folder = tmp_path / name
        folder.mkdir()
        (folder / "design.md").write_text(body, encoding="utf-8")
    assert plan_revision(tmp_path / "design-ticked") != plan_revision(
        tmp_path / "design-unticked"
    )


def test_line_endings_and_ticks_together(tmp_path: Path) -> None:
    assert _plan(tmp_path, "- [x] One\r\n- [ ] Two\r\n", name="crlf") == _plan(
        tmp_path, "- [ ] One\n- [x] Two\n", name="lf"
    )
