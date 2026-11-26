"""List every workspace requirement with its phase, state and next action."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest

from clear_ui_ws import DIRTY_REPOS, EXPECTED, build_workspace, use_file_check_validate
from lenses.requirements.read_model import (
    build_requirements_list,
    discover_repos,
    requirement_item,
    run_summary,
    split_key,
)

_HEX16 = re.compile(r"^[0-9a-f]{16}$")
_ITEM_KEYS = {
    "key",
    "epic_id",
    "repo",
    "wbs_rel",
    "title",
    "column",
    "phase",
    "state",
    "state_label",
    "overlays",
    "change_slug",
    "agent",
    "next_action",
    "needs_you",
    "requirement_revision",
    "plan_revision",
}
_NEXT_ACTION_KEYS = {"id", "label", "enabled", "blocked_reason", "section"}
_DIRTY_REASON = "The repository has uncommitted changes."
_PHASES = (
    {"id": "define", "label": "Define"},
    {"id": "plan", "label": "Plan"},
    {"id": "build", "label": "Build"},
    {"id": "review", "label": "Review"},
    {"id": "release", "label": "Release"},
)


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _by_key(payload: dict) -> dict[str, dict]:
    return {item["key"]: item for item in payload["requirements"]}


def test_every_fixture_requirement_matches_expected(ws: Path) -> None:
    by_key = _by_key(build_requirements_list(ws))
    assert set(by_key) == set(EXPECTED)
    for key, (column, phase, state, action_id, enabled) in EXPECTED.items():
        item = by_key[key]
        assert item["column"] == column, key
        assert item["phase"] == phase, key
        assert item["state"] == state, key
        assert item["next_action"]["id"] == action_id, key
        assert item["next_action"]["enabled"] is enabled, key


def test_shared_epic_id_resolves_per_repo(ws: Path) -> None:
    by_key = _by_key(build_requirements_list(ws))
    assert (by_key["alpha:M1E1"]["phase"], by_key["alpha:M1E1"]["state"]) == ("define", "draft")
    assert (by_key["beta:M1E1"]["phase"], by_key["beta:M1E1"]["state"]) == ("build", "ready")


def test_item_shape(ws: Path) -> None:
    item = _by_key(build_requirements_list(ws))["alpha:M1E3"]
    assert set(item) == _ITEM_KEYS
    assert set(item["next_action"]) == _NEXT_ACTION_KEYS
    assert item["state_label"] == "Awaiting approval"
    assert _HEX16.fullmatch(item["requirement_revision"])
    assert _HEX16.fullmatch(item["plan_revision"])
    assert item["needs_you"] is True


def test_draft_has_requirement_revision_but_no_plan_revision(ws: Path) -> None:
    item = _by_key(build_requirements_list(ws))["alpha:M1E1"]
    assert _HEX16.fullmatch(item["requirement_revision"])
    assert item["plan_revision"] == ""


def test_failed_gate_blocks(ws: Path) -> None:
    item = _by_key(build_requirements_list(ws))["alpha:M1E6"]
    assert item["state"] == "blocked"
    assert "blocked" not in item["overlays"]


def test_dirty_repo_disables_assign_and_fix_with_reason(ws: Path) -> None:
    payload = build_requirements_list(ws)
    by_key = _by_key(payload)
    assert by_key["beta:M1E1"]["next_action"]["blocked_reason"] == _DIRTY_REASON
    assert by_key["beta:M1E2"]["next_action"]["blocked_reason"] == _DIRTY_REASON
    assert by_key["beta:M1E3"]["next_action"]["enabled"] is True
    dirty = {row["name"] for row in payload["repos"] if row["dirty"]}
    assert dirty == set(DIRTY_REPOS)


def test_read_only_disables_everything_and_sets_can_mutate_false(ws: Path) -> None:
    payload = build_requirements_list(ws, read_only=True)
    assert payload["can_mutate"] is False
    assert all(item["needs_you"] is False for item in payload["requirements"])


def test_deploy_flag_does_not_disturb_other_actions(ws: Path) -> None:
    def flags(payload: dict) -> list[tuple[str, str, bool]]:
        return [
            (item["key"], item["next_action"]["id"], item["next_action"]["enabled"])
            for item in payload["requirements"]
        ]

    assert flags(build_requirements_list(ws, deploy_enabled=False)) == flags(build_requirements_list(ws))


def test_title_strips_the_epic_prefix(ws: Path) -> None:
    assert _by_key(build_requirements_list(ws))["alpha:M1E3"]["title"] == "Export requirement evidence"
    card = {
        "epic_id": "M1E9",
        "title": "Epic: M1E9",
        "column": "intent",
        "overlays": [],
        "change_slug": "",
        "actor": "",
    }
    item = requirement_item(
        ws,
        "alpha",
        "alpha/docs/requirements/WBS.md",
        card,
        repo_dirty=False,
        read_only=False,
        deploy_enabled=True,
    )
    assert item["title"] == "M1E9"


def test_repo_filter(ws: Path) -> None:
    payload = build_requirements_list(ws, repo_filter=["beta"])
    assert [row["name"] for row in payload["repos"]] == ["beta"]
    assert payload["requirements"]
    assert {item["key"].split(":", 1)[0] for item in payload["requirements"]} == {"beta"}


def test_order_is_repo_then_wbs(ws: Path) -> None:
    keys = [item["key"] for item in build_requirements_list(ws)["requirements"]]
    assert keys == [f"alpha:M1E{n}" for n in range(1, 9)] + [f"beta:M1E{n}" for n in range(1, 4)]


def test_phases_and_generated_at(ws: Path) -> None:
    payload = build_requirements_list(ws, now=datetime(2026, 11, 26, 10, 0, 0, tzinfo=timezone.utc))
    assert payload["phases"] == list(_PHASES)
    assert payload["generated_at"] == "2026-11-26T10:00:00Z"


def test_non_epic_repo_listed_without_requirements(ws: Path) -> None:
    wbs = ws / "gamma" / "docs" / "requirements" / "WBS.md"
    wbs.parent.mkdir(parents=True)
    wbs.write_text(
        "\n".join(
            [
                "# Gamma",
                "",
                "| Story | Title |",
                "|---|---|",
                "| S1 | A plain story |",
                "",
            ]
        ),
        encoding="utf-8",
    )
    payload = build_requirements_list(ws)
    gamma = next(row for row in payload["repos"] if row["name"] == "gamma")
    assert gamma["profile"] == "spark"
    assert all(not item["key"].startswith("gamma:") for item in payload["requirements"])


def test_broken_repo_is_reported_not_fatal(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import lenses.requirements.read_model as read_model

    real = read_model.build_epic_spec_board_payload

    def boom(workspace_root, *, repo_hint, wbs_rel, roadmap_rel=None):
        if repo_hint == "beta":
            raise RuntimeError("boom")
        return real(workspace_root, repo_hint=repo_hint, wbs_rel=wbs_rel, roadmap_rel=roadmap_rel)

    monkeypatch.setattr(read_model, "build_epic_spec_board_payload", boom)
    payload = build_requirements_list(ws)
    assert {item["key"] for item in payload["requirements"]} == {key for key in EXPECTED if key.startswith("alpha:")}
    assert payload["errors"] == [{"repo": "beta", "error": "RuntimeError: boom"}]


def test_hidden_and_root_wbs_are_not_repos(ws: Path) -> None:
    before = discover_repos(ws)
    hidden = ws / ".hidden" / "docs" / "requirements" / "WBS.md"
    hidden.parent.mkdir(parents=True)
    hidden.write_text("# Hidden\n", encoding="utf-8")
    root_wbs = ws / "docs" / "requirements" / "WBS.md"
    root_wbs.parent.mkdir(parents=True)
    root_wbs.write_text("# Root\n", encoding="utf-8")
    assert discover_repos(ws) == before


def test_split_key() -> None:
    assert split_key("alpha:m1e2") == ("alpha", "M1E2")
    for bad in ("M1E2", "alpha:", ":M1E2", "alpha:M1E2S1", "../x:M1E2", ".git:M1E2", "a/b:M1E2", "a:b:M1E2"):
        with pytest.raises(ValueError):
            split_key(bad)


def test_no_host_path_in_the_list_or_a_record(ws: Path) -> None:
    from lenses.requirements.record import build_requirement_record

    payloads = [build_requirements_list(ws)]
    payloads += [build_requirement_record(ws, key) for key in EXPECTED]
    for payload in payloads:
        assert str(ws) not in json.dumps(payload)


def _write_run(ws: Path, slug: str, result: dict | None, request: dict | None = None) -> None:
    run_dir = ws / ".lenses-local" / "epic-runs" / slug
    run_dir.mkdir(parents=True, exist_ok=True)
    if request is not None:
        (run_dir / "workcell-request.json").write_text(json.dumps(request), encoding="utf-8")
    if result is not None:
        (run_dir / "workcell-result.json").write_text(json.dumps(result), encoding="utf-8")


def test_run_summary_verdicts(ws: Path) -> None:
    pending = run_summary(ws, "epic-m1e5")
    assert pending is not None and pending["verdict"] == "pending"
    failed = run_summary(ws, "epic-m1e6")
    assert failed is not None and failed["verdict"] == "fail" and failed["gate"] == "unit-tests"
    passed = run_summary(ws, "epic-m1e7")
    assert passed is not None and passed["verdict"] == "pass" and len(passed["commit"]) == 40
    assert run_summary(ws, "no-such-change") is None

    assert failed["request_path"] == ".lenses-local/epic-runs/epic-m1e6/workcell-request.json"

    _write_run(ws, "status-passed", {"status": "passed"})
    assert run_summary(ws, "status-passed")["verdict"] == "pass"
    _write_run(ws, "verdict-error", {"verdict": "error"})
    assert run_summary(ws, "verdict-error")["verdict"] == "fail"
    _write_run(ws, "ok-wins", {"ok": True, "verdict": "fail"})
    assert run_summary(ws, "ok-wins")["verdict"] == "pass"
    _write_run(ws, "empty-result", {}, request={"forge_run_id": "run-empty-1"})
    assert run_summary(ws, "empty-result")["verdict"] == "unknown"
