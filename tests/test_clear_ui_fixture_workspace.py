"""The clear UI fixture workspace produces the Spec Flow columns and conditions its table promises.

This guards the fixture itself: every later requirements test and every Playwright spec relies on it.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pytest

from clear_ui_ws import DIRTY_REPOS, EXPECTED, ORPHAN_RUN, build_workspace, use_file_check_validate
from lenses.epic_apply.runner import epic_run_dir, load_workcell_result
from lenses.epic_spec_board import build_epic_spec_board_payload
from lenses.scan import git_info


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _cards(ws: Path, repo: str) -> dict[str, dict]:
    payload = build_epic_spec_board_payload(ws, repo_hint=repo, wbs_rel=f"{repo}/docs/requirements/WBS.md")
    assert payload["ok"] and payload["profile"] == "epic", payload
    return {c["epic_id"]: c for c in payload["cards"]}


def test_every_expected_requirement_is_in_its_column(ws: Path) -> None:
    cards = {repo: _cards(ws, repo) for repo in ("alpha", "beta")}
    seen = {f"{repo}:{eid}" for repo, by_id in cards.items() for eid in by_id}
    assert seen == set(EXPECTED)
    for key, (column, _phase, _state, _action, _enabled) in EXPECTED.items():
        repo, eid = key.split(":")
        assert cards[repo][eid]["column"] == column, key


def test_fixture_covers_every_column(ws: Path) -> None:
    from lenses.epic_spec_board import SPEC_FLOW_COLUMNS

    assert {row[0] for row in EXPECTED.values()} == set(SPEC_FLOW_COLUMNS)


def test_shared_epic_id_differs_per_repo(ws: Path) -> None:
    assert _cards(ws, "alpha")["M1E1"]["column"] == "intent"
    assert _cards(ws, "beta")["M1E1"]["column"] == "charged"


def test_overlays(ws: Path) -> None:
    alpha, beta = _cards(ws, "alpha"), _cards(ws, "beta")
    assert "blocked" in beta["M1E2"]["overlays"]
    assert "wiki_stale" in beta["M1E3"]["overlays"]
    for eid, card in alpha.items():
        assert "wiki_stale" not in card["overlays"], eid
        assert "blocked" not in card["overlays"], eid
        assert "l4_hold" not in card["overlays"], eid


def test_only_the_declared_repos_are_dirty(ws: Path) -> None:
    for repo in ("alpha", "beta"):
        assert git_info(ws / repo).dirty is (repo in DIRTY_REPOS), repo


def test_runs(ws: Path) -> None:
    def result(slug: str) -> dict | None:
        return load_workcell_result(epic_run_dir(ws, slug))

    assert (epic_run_dir(ws, "epic-m1e5") / "workcell-request.json").is_file()
    assert result("epic-m1e5") is None
    failed = result("epic-m1e6")
    assert failed and failed["ok"] is False and failed["failed_gate"] == "unit-tests"
    passed = result("epic-m1e7")
    assert passed and passed["ok"] is True and len(passed["commit"]) == 40
    orphan = result(ORPHAN_RUN)
    assert orphan and orphan["ok"] is True
    request = json.loads((epic_run_dir(ws, ORPHAN_RUN) / "workcell-request.json").read_text(encoding="utf-8"))
    assert "epic_id" not in request["launch_pack"]


def test_fake_workcell_writes_a_result_and_honours_the_mode_file(ws: Path) -> None:
    cli = ws / "forge-workcells" / ".venv" / "bin" / "forge-workcells"
    request = epic_run_dir(ws, "epic-m1e4") / "workcell-request.json"
    request.parent.mkdir(parents=True)
    request.write_text(json.dumps({"launch_pack": {"change_slug": "epic-m1e4", "repo": "alpha"}}), encoding="utf-8")
    out = request.parent / "workcell-out"

    def run() -> tuple[int, dict]:
        proc = subprocess.run(
            [str(cli), "run", "--workcell", "cursor_cli", "--request", str(request), "--out-dir", str(out)],
            capture_output=True, text=True, timeout=20,
        )
        return proc.returncode, json.loads((out / "workcell-result.json").read_text(encoding="utf-8"))

    code, doc = run()
    assert code == 0 and doc["ok"] is True and doc["fake"] is True and len(doc["commit"]) == 40

    (ws / ".lenses-local" / "fake-workcell-mode").write_text("fail\n", encoding="utf-8")
    code, doc = run()
    assert code == 1 and doc["ok"] is False and doc["failed_gate"] == "unit-tests"
