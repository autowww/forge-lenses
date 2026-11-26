"""Full record of one requirement, agreeing with the list item for the same key."""

from __future__ import annotations

from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.read_model import build_requirements_list
from lenses.requirements.record import build_requirement_record

_READ_ONLY_REASON = "You have read-only access to this repository."
_SECTION_IDS = ["overview", "plan", "agent", "evidence", "release"]
_CURRENT_SECTION = {
    "alpha:M1E1": "overview",
    "alpha:M1E3": "plan",
    "alpha:M1E5": "agent",
    "alpha:M1E7": "evidence",
    "alpha:M1E8": "release",
}


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def test_record_agrees_with_list_for_every_requirement(ws: Path) -> None:
    for item in build_requirements_list(ws)["requirements"]:
        record = build_requirement_record(ws, item["key"])
        assert record["ok"] is True, item["key"]
        for field, value in item.items():
            assert record[field] == value, (item["key"], field)


def test_detail_fields_present(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3")
    assert "Operators asked for this" in record["outcome"]
    assert record["spec_excerpt"]
    assert record["validate_ok"] is True
    assert record["size_gate"]["has_spec"] is True
    assert isinstance(record["dual_wiki"], dict)
    assert record["run"] is None
    assert record["approvals"] == []
    assert record["events"] == []
    assert record["release"] is None
    assert record["can_mutate"] is True
    assert record["repo_dirty"] is False


def test_draft_record_without_change(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E1")
    assert record["outcome"] == ""
    assert record["spec_excerpt"] == ""
    assert record["validate_ok"] is False
    assert record["run"] is None
    current = [row["id"] for row in record["sections"] if row["current"]]
    assert current == ["overview"]


def test_sections_mark_exactly_one_current(ws: Path) -> None:
    for key, expected in _CURRENT_SECTION.items():
        sections = build_requirement_record(ws, key)["sections"]
        assert [row["id"] for row in sections] == _SECTION_IDS, key
        current = [row["id"] for row in sections if row["current"]]
        assert current == [expected], key


def test_run_is_attached(ws: Path) -> None:
    pending = build_requirement_record(ws, "alpha:M1E5")
    assert pending["run"]["verdict"] == "pending"
    failed = build_requirement_record(ws, "alpha:M1E6")
    assert failed["run"]["verdict"] == "fail"
    assert failed["run"]["gate"] == "unit-tests"
    passed = build_requirement_record(ws, "alpha:M1E7")
    assert passed["run"]["verdict"] == "pass"
    assert len(passed["run"]["commit"]) == 40


def test_stale_docs_record(ws: Path) -> None:
    record = build_requirement_record(ws, "beta:M1E3")
    assert record["state"] == "docs_stale"
    assert record["size_gate"]["wiki_stale"] is True
    assert record["repo_dirty"] is True


def test_shared_epic_id_gives_two_different_records(ws: Path) -> None:
    alpha = build_requirement_record(ws, "alpha:M1E1")
    beta = build_requirement_record(ws, "beta:M1E1")
    assert alpha["phase"] != beta["phase"]
    assert alpha["title"] != beta["title"]
    assert alpha["requirement_revision"] != beta["requirement_revision"]


def test_key_is_case_insensitive_for_the_epic_id(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:m1e3")
    assert record["key"] == "alpha:M1E3"


def test_invalid_key_is_a_clean_error(ws: Path) -> None:
    for key in ("M1E3", "alpha:", "../alpha:M1E3", "alpha/x:M1E3"):
        record = build_requirement_record(ws, key)
        assert record["ok"] is False, key
        assert record["error"] == "invalid_key", key
        assert record["detail"], key


def test_unknown_requirement_is_a_clean_error(ws: Path) -> None:
    for key in ("alpha:M9E9", "nosuchrepo:M1E1"):
        record = build_requirement_record(ws, key)
        assert record["ok"] is False, key
        assert record["error"] == "requirement_not_found", key


def test_unknown_repo_never_touches_the_file_system(ws: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import lenses.requirements.record as record_mod

    def boom(*_args, **_kwargs):
        raise AssertionError("board or hub was called")

    monkeypatch.setattr(record_mod, "build_epic_spec_board_payload", boom)
    monkeypatch.setattr(record_mod, "build_epic_hub_payload", boom)
    record = build_requirement_record(ws, "nosuchrepo:M1E1")
    assert record["error"] == "requirement_not_found"


def test_read_only_record(ws: Path) -> None:
    record = build_requirement_record(ws, "alpha:M1E3", read_only=True)
    assert record["can_mutate"] is False
    assert record["next_action"]["enabled"] is False
    assert record["next_action"]["blocked_reason"] == _READ_ONLY_REASON
