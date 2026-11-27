"""Each production invariant names one existing negative test.

The requirements package and the clear UI must not embed the fixture workspace.
"""

from __future__ import annotations

from pathlib import Path

_REPO = Path(__file__).resolve().parents[1]

# File and test the locked design already requires for each invariant.
_INVARIANTS: tuple[tuple[str, str], ...] = (
    (
        "tests/test_requirements_validity.py",
        "test_a_plan_approval_is_listed_and_does_not_move_the_requirement",
    ),
    (
        "tests/test_requirements_element_event.py",
        "test_sent_and_acknowledged_are_refused",
    ),
    (
        "tests/test_requirements_validity.py",
        "test_a_plan_approval_for_another_plan_revision_is_invalid",
    ),
    (
        "tests/test_requirements_validity.py",
        "test_an_evidence_approval_is_invalid_without_its_run",
    ),
    (
        "tests/test_requirements_link_run.py",
        "test_linking_an_orphan_run_shows_its_verdict_and_keeps_the_column",
    ),
    (
        "tests/test_requirements_assign.py",
        "test_a_dirty_repository_is_not_assigned",
    ),
    (
        "tests/test_requirements_mutations.py",
        "test_the_same_request_is_replayed_and_runs_once",
    ),
    (
        "tests/test_requirements_mutations.py",
        "test_a_viewer_is_403_read_only",
    ),
    (
        "tests/test_requirements_release_state.py",
        "test_a_complete_status_without_an_orchestrator_event_is_not_complete",
    ),
    (
        "lenses-enterprise/src/features/clear/settings/SettingsLayout.test.tsx",
        "test_optional_modules_appear_only_when_enabled",
    ),
)

_FORBIDDEN = ("clear_ui_workspace", "LENSES_SEED", "example.org")


def _names_test(source: str, name: str) -> bool:
    return f"def {name}" in source or f"it('{name}'" in source


def test_each_invariant_names_a_test_that_exists() -> None:
    assert len(_INVARIANTS) == 10
    missing: list[str] = []
    for relative, name in _INVARIANTS:
        path = _REPO / relative
        if not path.is_file():
            missing.append(f"missing file {relative}")
            continue
        source = path.read_text(encoding="utf-8")
        if not _names_test(source, name):
            missing.append(f"{relative} does not define {name}")
    assert missing == []


def _python_requirements() -> list[Path]:
    root = _REPO / "lenses" / "requirements"
    assert root.is_dir(), root
    return sorted(path for path in root.rglob("*.py") if path.is_file())


def _clear_ui_sources() -> list[Path]:
    root = _REPO / "lenses-enterprise" / "src" / "features" / "clear"
    assert root.is_dir(), root
    return sorted(
        path
        for path in root.rglob("*")
        if path.is_file() and path.suffix in {".ts", ".tsx"}
    )


def test_the_clear_ui_does_not_embed_the_fixture() -> None:
    files = [*_python_requirements(), *_clear_ui_sources()]
    assert files
    hits: list[str] = []
    for path in files:
        source = path.read_text(encoding="utf-8")
        for token in _FORBIDDEN:
            if token in source:
                hits.append(f"{path.relative_to(_REPO)} contains {token}")
    assert hits == []
