"""Link an existing run onto a requirement that has a change and no run."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import open_access
from lenses.requirements.ledger import read_events
from lenses.requirements.mutations import handle_requirements_post
from lenses.requirements.read_model import build_requirements_list

_LINK = "/api/requirements/{key}/runs/link"
_ORPHAN = Path(".lenses-local") / "epic-runs" / "orphan-run-1"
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
    )
    if "row" not in sent:
        return handled, None, None, {}
    status, payload, headers = sent["row"]
    return handled, status, payload, headers


def _link(ws: Path, key: str, run_slug: str, *, idempotency_key: str = "idem-key-0001"):
    return _post(ws, _LINK.format(key=key), {"run_slug": run_slug}, key=idempotency_key)


def _request(ws: Path) -> dict:
    return json.loads((ws / _ORPHAN / "workcell-request.json").read_text(encoding="utf-8"))


def _linked(ws: Path, key: str) -> list[dict]:
    return [event for event in read_events(ws, key) if event["type"] == "run.linked"]


def _list_item(ws: Path, key: str) -> dict:
    for item in build_requirements_list(ws)["requirements"]:
        if item["key"] == key:
            return item
    raise AssertionError(f"no list item {key}")


def test_linking_an_orphan_run_shows_its_verdict_and_keeps_the_column(ws: Path) -> None:
    result_path = ws / _ORPHAN / "workcell-result.json"
    original = result_path.read_bytes()
    _handled, status, body, _headers = _link(ws, "alpha:M1E3", "orphan-run-1")
    assert status == 200
    assert body["run"]["verdict"] == "pass"
    assert body["run"]["run_id"] == "run-orphan-run-1-1"
    assert body["column"] == "ready"
    assert body["phase"] == "plan"
    assert body["state"] == "awaiting_approval"
    assert body["next_action"]["id"] == "plan.approve"
    item = _list_item(ws, "alpha:M1E3")
    assert set(item) == _ITEM_KEYS
    assert item["column"] == "ready"
    assert item["phase"] == "plan"
    assert item["state"] == "awaiting_approval"
    assert item["next_action"]["id"] == "plan.approve"
    assert result_path.read_bytes() == original
    request = _request(ws)
    assert request["launch_pack"]["repo"] == "alpha"
    assert request["launch_pack"]["epic_id"] == "M1E3"
    assert request["forge_run_id"] == "run-orphan-run-1-1"
    events = _linked(ws, "alpha:M1E3")
    assert len(events) == 1
    assert events[0]["run_id"] == "run-orphan-run-1-1"
    assert events[0]["payload"] == {"run_slug": "orphan-run-1"}


def test_a_second_link_is_refused(ws: Path) -> None:
    _handled, status, _body, _headers = _link(ws, "alpha:M1E3", "orphan-run-1")
    assert status == 200
    _handled, status, body, _headers = _link(
        ws, "alpha:M1E3", "orphan-run-1", idempotency_key="idem-key-0002"
    )
    assert status == 409
    assert body["error"] == "requirement_has_run"
    assert body["detail"] == "This requirement already has a run."
    assert len(_linked(ws, "alpha:M1E3")) == 1


def test_a_run_from_another_repository_is_refused(ws: Path) -> None:
    _handled, status, body, _headers = _link(ws, "beta:M1E1", "orphan-run-1")
    assert status == 409
    assert body["error"] == "run_repo_mismatch"
    assert body["detail"] == "That run belongs to a different repository."
    assert "epic_id" not in _request(ws)["launch_pack"]
    assert _linked(ws, "beta:M1E1") == []


def test_a_run_already_named_for_another_epic_is_refused(ws: Path) -> None:
    path = ws / _ORPHAN / "workcell-request.json"
    request = json.loads(path.read_text(encoding="utf-8"))
    request["launch_pack"]["epic_id"] = "M1E8"
    path.write_text(json.dumps(request, indent=2) + "\n", encoding="utf-8")
    _handled, status, body, _headers = _link(ws, "alpha:M1E3", "orphan-run-1")
    assert status == 409
    assert body["error"] == "run_already_linked"
    assert body["detail"] == "That run is already linked to a different requirement."
    again = json.loads(path.read_text(encoding="utf-8"))
    assert again["launch_pack"]["epic_id"] == "M1E8"


def test_a_requirement_that_already_has_a_run_is_refused(ws: Path) -> None:
    _handled, status, body, _headers = _link(ws, "alpha:M1E5", "orphan-run-1")
    assert status == 409
    assert body["error"] == "requirement_has_run"
    assert body["detail"] == "This requirement already has a run."


def test_a_requirement_without_a_change_is_refused(ws: Path) -> None:
    _handled, status, body, _headers = _link(ws, "alpha:M1E1", "orphan-run-1")
    assert status == 409
    assert body["error"] == "requirement_has_no_change"
    assert body["detail"] == "This requirement has no change to link a run to."


def test_a_bad_run_name_is_400(ws: Path) -> None:
    _handled, status, body, _headers = _link(ws, "alpha:M1E3", "orphan/run-1")
    assert status == 400
    assert body["error"] == "invalid_run"
    assert body["detail"] == "Name the run with letters, digits and hyphens."


def test_an_unknown_run_is_404(ws: Path) -> None:
    _handled, status, body, _headers = _link(ws, "alpha:M1E3", "no-such-run")
    assert status == 404
    assert body["error"] == "run_not_found"
    assert body["detail"] == "That run is not in this workspace."
