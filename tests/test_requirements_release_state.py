"""Production release state is derived from request flags and orchestrator words."""

from __future__ import annotations

from lenses.requirements.release import RELEASE_STATES, derive_release_state


def test_the_eight_states_are_named_in_order() -> None:
    assert RELEASE_STATES == (
        "requested",
        "awaiting_reply",
        "queued",
        "running",
        "verifying",
        "complete",
        "failed",
        "rolled_back",
    )


def test_a_request_with_no_orchestrator_row_is_requested() -> None:
    assert derive_release_state(requested=True) == "requested"


def test_a_pending_reply_is_awaiting_reply() -> None:
    assert derive_release_state(requested=True, reply_pending=True) == "awaiting_reply"


def test_an_orchestrator_pending_release_is_queued() -> None:
    assert derive_release_state(orchestrator_status="pending") == "queued"


def test_deploying_is_running_and_promoting_is_verifying() -> None:
    assert derive_release_state(orchestrator_status="deploying") == "running"
    assert derive_release_state(orchestrator_status="promoting") == "verifying"


def test_a_successful_deploy_event_is_complete() -> None:
    assert (
        derive_release_state(
            orchestrator_status="complete",
            orchestrator_event="deploy",
            orchestrator_ok=True,
        )
        == "complete"
    )
    assert (
        derive_release_state(
            orchestrator_status="complete",
            orchestrator_event="promote",
            orchestrator_ok=True,
        )
        == "complete"
    )


def test_a_complete_status_without_an_orchestrator_event_is_not_complete() -> None:
    assert derive_release_state(orchestrator_status="complete", orchestrator_event="") == "verifying"
    assert (
        derive_release_state(
            orchestrator_status="complete",
            orchestrator_event="release.approved",
            orchestrator_ok=True,
        )
        == "verifying"
    )


def test_a_failed_deploy_is_failed() -> None:
    assert derive_release_state(orchestrator_status="deploy_failed") == "failed"
    assert (
        derive_release_state(
            orchestrator_status="promoting",
            orchestrator_event="promote",
            orchestrator_ok=False,
        )
        == "failed"
    )


def test_a_rollback_event_is_rolled_back() -> None:
    assert (
        derive_release_state(orchestrator_status="deploying", orchestrator_event="rollback")
        == "rolled_back"
    )


def test_an_unknown_orchestrator_status_is_queued() -> None:
    assert derive_release_state(orchestrator_status="banana") == "queued"


def test_nothing_requested_is_absent() -> None:
    assert derive_release_state() is None
