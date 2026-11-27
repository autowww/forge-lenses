"""Request a release. The request is recorded and stays requested."""

from __future__ import annotations

from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import open_access
from lenses.requirements.approvals import ActionRefused
from lenses.requirements.ledger import read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.record import build_requirement_record

_APPROVE = "/api/requirements/{key}/evidence/approve"
_RELEASE = "/api/requirements/{key}/release"
_REQUIREMENT = "alpha:M1E7"
_DEPLOY = Path(".lenses-local") / "deploy-orchestration.json"
_OFF = "Release orchestration is turned off for this workspace."


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _post(
    ws: Path,
    path: str,
    body: dict,
    *,
    key: str | None = "idem-key-0001",
    access_for=None,
    client_allowed: bool = True,
    deploy_enabled: bool = True,
):
    sent: dict = {}

    def send(status: int, payload: dict, extra_headers: dict | None = None) -> None:
        sent["row"] = (status, payload, extra_headers or {})

    handled = handle_requirements_post(
        workspace_root=ws,
        post_path=path,
        body=body,
        idempotency_key=key,
        access_for=open_access() if access_for is None else access_for,
        client_allowed=client_allowed,
        send_json=send,
        deploy_enabled=deploy_enabled,
    )
    if "row" not in sent:
        return handled, None, None, {}
    status, payload, headers = sent["row"]
    return handled, status, payload, headers


def _of_type(ws: Path, key: str, event_type: str) -> list[dict]:
    return [event for event in read_events(ws, key) if event["type"] == event_type]


def _approve(ws: Path) -> dict:
    record = build_requirement_record(ws, _REQUIREMENT)
    run = record["run"]
    body = {
        "requirement_revision": record["requirement_revision"],
        "plan_revision": record["plan_revision"],
        "run_id": run["run_id"],
        "commit": run["commit"],
    }
    _handled, status, _payload, _headers = _post(
        ws,
        _APPROVE.format(key=_REQUIREMENT),
        body,
        key="idem-approve-01",
    )
    assert status == 200
    return body


def _release_body(evidence: dict, *, commit: str | None = None) -> dict:
    return {
        "requirement_revision": evidence["requirement_revision"],
        "plan_revision": evidence["plan_revision"],
        "commit": evidence["commit"] if commit is None else commit,
    }


def test_a_release_request_is_recorded_and_not_complete(ws: Path) -> None:
    evidence = _approve(ws)
    _handled, status, body, _headers = _post(
        ws,
        _RELEASE.format(key=_REQUIREMENT),
        _release_body(evidence),
        key="idem-release-01",
    )
    assert status == 200
    assert body["release"] == {
        "state": "requested",
        "run_id": evidence["run_id"],
        "commit": evidence["commit"],
    }
    events = _of_type(ws, _REQUIREMENT, "release.requested")
    assert len(events) == 1
    event = events[0]
    assert event["run_id"] == evidence["run_id"]
    assert event["commit"] == evidence["commit"]
    assert event["payload"] == {}
    assert not (ws / _DEPLOY).exists()


def test_evidence_for_another_commit_is_refused(ws: Path) -> None:
    evidence = _approve(ws)
    _handled, status, body, _headers = _post(
        ws,
        _RELEASE.format(key=_REQUIREMENT),
        _release_body(evidence, commit="ffffffffffffffff"),
        key="idem-release-02",
    )
    assert status == 409
    assert body["error"] == "evidence_commit_mismatch"
    assert _of_type(ws, _REQUIREMENT, "release.requested") == []


def test_release_is_refused_when_orchestration_is_off(ws: Path) -> None:
    evidence = _approve(ws)
    _handled, status, body, _headers = _post(
        ws,
        _RELEASE.format(key=_REQUIREMENT),
        _release_body(evidence),
        key="idem-release-03",
        deploy_enabled=False,
    )
    assert status == 409
    assert body["error"] == "action_not_available"
    assert body["detail"] == _OFF
    assert _of_type(ws, _REQUIREMENT, "release.requested") == []


def test_a_repeated_key_records_one_release(ws: Path) -> None:
    evidence = _approve(ws)
    body = _release_body(evidence)
    path = _RELEASE.format(key=_REQUIREMENT)
    _handled, first, _payload, _headers = _post(ws, path, body, key="idem-release-04")
    _handled, second, _again, _headers = _post(ws, path, body, key="idem-release-04")
    assert first == 200
    assert second == 200
    assert len(_of_type(ws, _REQUIREMENT, "release.requested")) == 1


def test_stale_documentation_blocks_release(tmp_path: Path) -> None:
    from lenses.requirements.release import request_release

    record = {
        "key": "alpha:M1E7",
        "requirement_revision": "req-1",
        "plan_revision": "plan-1",
        "next_action": {
            "id": "release",
            "enabled": True,
            "blocked_reason": "",
        },
        "approvals": [
            {
                "kind": "evidence",
                "valid": True,
                "commit": "abc",
                "run_id": "run-1",
            }
        ],
        "dual_wiki": {"stale": True},
    }
    body = {
        "requirement_revision": "req-1",
        "plan_revision": "plan-1",
        "commit": "abc",
    }
    with pytest.raises(ActionRefused) as caught:
        request_release(
            tmp_path,
            record,
            body,
            actor="ada",
            idempotency_key="idem-stale-01",
        )
    assert caught.value.status == 409
    assert caught.value.error == "docs_stale"
