"""Epic-hub dialog: Ask stays read-only; Apply carries the selected task."""

from __future__ import annotations

import json
import sys
from pathlib import Path

_LENSES = Path(__file__).resolve().parents[1]
_WORKCELLS = _LENSES.parent / "forge-workcells" / "src"
for _path in (_LENSES, _WORKCELLS):
    if _path.is_dir() and str(_path) not in sys.path:
        sys.path.insert(0, str(_path))

from lenses.epic_apply.request_builder import build_workcell_request
from lenses.epic_hub_dialog import accept_plan, run_epic_hub_dialog
from lenses.sdlc_copilot.chat import parse_sdlc_copilot_request_body
from lenses.wbs_model import parse_wbs_markdown


def _product(tmp_path: Path) -> tuple[Path, Path]:
    repo = tmp_path / "product"
    change = repo / "openspec" / "changes" / "demo"
    (change / "specs" / "demo").mkdir(parents=True)
    (change / "proposal.md").write_text("# Demo\n\n## WBS Epic ID\n\nM1E1\n", encoding="utf-8")
    (change / "specs" / "demo" / "spec.md").write_text(
        "## M1E1S1\n\nThe system SHALL keep this sentence only in the spec.\n",
        encoding="utf-8",
    )
    (repo / "wbs.md").write_text("# WBS\n\n## M1E1 Demo\n", encoding="utf-8")
    charge = repo / "forge" / "charge.md"
    charge.parent.mkdir(parents=True)
    charge.write_text(
        "# Charge\n\n## Active Epics\n\n"
        "| # | id | OpenSpec change | status | actor |\n"
        "|---|-----|-----------------|--------|-------|\n",
        encoding="utf-8",
    )
    return repo, change


def _openspec_snapshot(repo: Path) -> dict[str, str]:
    root = repo / "openspec"
    return {
        str(path.relative_to(root)): path.read_text(encoding="utf-8")
        for path in root.rglob("*")
        if path.is_file()
    }


def test_ask_request_does_not_write_openspec(tmp_path: Path) -> None:
    repo, _change = _product(tmp_path)
    before = _openspec_snapshot(repo)
    charge_before = (repo / "forge" / "charge.md").read_text(encoding="utf-8")
    parsed = parse_sdlc_copilot_request_body(
        {"message": "What does the proposal say?", "dialog_mode": "ask", "tool_mode": "propose_writes"}
    )
    assert parsed["tool_mode"] == "read_only"
    result = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
        dialog_mode="ask",
        message="What does the proposal say?",
        story_id="M1E1S1",
    )
    assert result["ok"] is True
    assert result["tool_mode"] == "read_only"
    assert result["charged"] is False
    assert "Epic M1E1" in result["reply"]
    assert "openspec/changes/demo" in result["reply"]
    assert "only in the spec" not in result["reply"]
    assert "Ask — M1E1" in result["reply"]
    assert "only in the spec" in result["answer"]
    again = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
        dialog_mode="ask",
        message="What does the proposal say?",
        story_id="M1E1S1",
    )
    assert again["forge_run_id"] != result["forge_run_id"]
    assert not (tmp_path / ".lenses-local" / "epic-hub-dialog" / "m1e1" / "element-card.json").is_file()
    assert _openspec_snapshot(repo) == before
    polite = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
        dialog_mode="plan",
        message="looks good",
    )
    assert polite["charged"] is False
    assert (repo / "forge" / "charge.md").read_text(encoding="utf-8") == charge_before


def test_accept_plan_marks_charge(tmp_path: Path) -> None:
    repo, _change = _product(tmp_path)
    result = accept_plan(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
    )
    assert result["charged"] is True
    assert result["status"] == "planned"
    assert "M1E1" in (repo / "forge" / "charge.md").read_text(encoding="utf-8")


def test_apply_request_includes_task_when_slice_set(tmp_path: Path) -> None:
    change = tmp_path / "openspec" / "changes" / "demo"
    change.mkdir(parents=True)
    req = build_workcell_request(
        workspace_root=tmp_path,
        epic_id="M1E1",
        change_slug="demo",
        openspec_dir=change,
        repo_hint="product",
        spec_excerpt="",
        wbs_rel="product/wbs.md",
        story_id="M1E1S1",
        task_id="M1E1S1T1",
        repair_of="arun_debug",
    )
    assert req["launch_pack"]["task_id"] == "M1E1S1T1"
    assert req["launch_pack"]["story_id"] == "M1E1S1"
    assert req["launch_pack"]["repair_of"] == "arun_debug"


def test_classify_runs_before_an_epic_exists(tmp_path: Path) -> None:
    _product(tmp_path)
    result = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="",
        change_slug="",
        dialog_mode="classify",
        message="Add a status chip for the operator",
    )
    assert result["ok"] is True
    assert "Classify — l3_epic" in result["reply"]
    changes = tmp_path / "product" / "openspec" / "changes"
    assert sorted(path.name for path in changes.iterdir()) == ["demo"]


def test_plan_allocates_and_accept_inserts_wbs(tmp_path: Path) -> None:
    repo, _change = _product(tmp_path)
    wbs = repo / "wbs.md"
    wbs.write_text("#### Epic: M1E1 — Demo\n", encoding="utf-8")
    planned = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="",
        dialog_mode="plan",
        message="Add a status chip for the operator",
        allocate_next=True,
    )
    assert planned["ok"] is True
    assert planned["allocated_epic_id"] == "M1E2"
    assert planned["allocated_change_slug"]
    assert "Allocated M1E2" in planned["reply"]
    accepted = accept_plan(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E2",
        change_slug=planned["allocated_change_slug"],
    )
    assert accepted["charged"] is True
    assert accepted["wbs_inserted"] is True
    model = parse_wbs_markdown("product/wbs.md", wbs.read_text(encoding="utf-8"))
    assert "M1E2S1" in model.stories
    assert "M1E2S1T1" in model.tasks
    assert model.tasks["M1E2S1T1"].title == "Add a status chip for the operator"
    assert "M1E2" in (repo / "forge" / "charge.md").read_text(encoding="utf-8")
    card = json.loads(Path(accepted["card_path"]).read_text(encoding="utf-8"))
    assert card["kind"] == "accept"
    assert card["verdict"] == "planned"


def test_apply_stays_on_the_spec_board(tmp_path: Path) -> None:
    repo, _change = _product(tmp_path)
    before = _openspec_snapshot(repo)
    result = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
        dialog_mode="apply",
        message="Apply the task",
        story_id="M1E1S1",
        task_id="M1E1S1T1",
    )
    assert result["applied"] is False
    assert result["result_path"] == ""
    assert "spec board" in result["reply"]
    assert _openspec_snapshot(repo) == before
    card = json.loads(Path(result["card_path"]).read_text(encoding="utf-8"))
    assert card["kind"] == "apply"
    assert card["verdict"] == "queued-on-spec-board"


def test_verify_does_not_run_spec_shell(tmp_path: Path) -> None:
    repo, change = _product(tmp_path)
    feature = repo / "src" / "app.py"
    feature.parent.mkdir(parents=True)
    feature.write_text("VALUE = 1\n", encoding="utf-8")
    (change / "specs" / "demo" / "spec.md").write_text(
        "# demo\n\nThe system SHALL keep this sentence only in the spec.\n\n"
        "### Scenario: blocked\n\n"
        "Check: python3 -c \"print('ok')\"\n",
        encoding="utf-8",
    )
    result = run_epic_hub_dialog(
        tmp_path,
        repo_hint="product",
        wbs_rel="product/wbs.md",
        epic_id="M1E1",
        change_slug="demo",
        dialog_mode="verify",
        message="Verify the scenario",
    )
    assert "Verify — incomplete" in result["reply"]
    assert result["answer"] == "incomplete"
    assert feature.read_text(encoding="utf-8") == "VALUE = 1\n"
    card = json.loads(Path(result["card_path"]).read_text(encoding="utf-8"))
    assert card["kind"] == "verify"
