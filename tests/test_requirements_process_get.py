"""GET /api/agents/process: lanes, nodes, edges, queues, and unlinked runs."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate
from lenses.requirements.access import RepoAccess
from lenses.requirements.ledger import append_event
from lenses.requirements.process import NODE_IDS, handle_process_get

_ACTOR = "local-dev@lenses.loopback"
_PROCESS = "/api/agents/process"

_LABELS = {
    "define": ("Define outcome", "people"),
    "plan": ("Draft plan", "agents"),
    "approve": ("Approve plan", "people"),
    "assign": ("Prepare work", "agents"),
    "execute": ("Implement & run", "workcells"),
    "verify": ("Test & check docs", "agents"),
    "evidence": ("Accept evidence", "people"),
    "release": ("Approve release", "people"),
    "deploy": ("Deploy & verify", "workcells"),
}

_EDGES = (
    {"from": "define", "to": "plan", "type": "handoff"},
    {"from": "plan", "to": "approve", "type": "handoff"},
    {"from": "approve", "to": "assign", "type": "handoff"},
    {"from": "assign", "to": "execute", "type": "handoff"},
    {"from": "execute", "to": "verify", "type": "handoff"},
    {"from": "verify", "to": "evidence", "type": "handoff"},
    {"from": "evidence", "to": "release", "type": "handoff"},
    {"from": "release", "to": "deploy", "type": "handoff"},
    {"from": "verify", "to": "assign", "type": "retry", "label": "Fix & retest"},
)


@pytest.fixture()
def ws(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    use_file_check_validate(monkeypatch)
    return build_workspace(tmp_path / "ws")


def _capture() -> tuple[list[tuple[int, dict]], object]:
    sent: list[tuple[int, dict]] = []

    def send(code: int, body: dict) -> None:
        sent.append((code, body))

    return sent, send


def _get(ws: Path, access_for=None) -> tuple[int, dict]:
    sent, send = _capture()
    assert handle_process_get(
        workspace_root=ws,
        path=_PROCESS,
        send_json=send,
        access_for=access_for,
    )
    return sent[-1]


def test_the_process_lists_nodes_edges_and_the_orphan_run(ws: Path) -> None:
    code, body = _get(ws)
    assert code == 200
    assert body["ok"] is True
    assert [node["id"] for node in body["nodes"]] == list(NODE_IDS)
    assert body["lanes"] == [
        {"id": "people", "label": "People"},
        {"id": "agents", "label": "Agents"},
        {"id": "workcells", "label": "Workcells"},
    ]
    for node in body["nodes"]:
        label, lane = _LABELS[node["id"]]
        assert node["label"] == label
        assert node["lane"] == lane
        assert node["queue"] == []
    assert body["edges"] == list(_EDGES)
    assert body["edges"][-1]["label"] == "Fix & retest"
    assert len(body["unlinked_runs"]) == 1
    row = body["unlinked_runs"][0]
    assert set(row) == {"run_slug", "run_id", "verdict", "repo", "commit"}
    assert row["run_slug"] == "orphan-run-1"
    assert row["run_id"] == "run-orphan-run-1-1"
    assert row["verdict"] == "pass"
    assert row["repo"] == "alpha"
    assert row["commit"]
    text = json.dumps(body)
    assert "request_path" not in text
    assert "/home" not in text
    assert "epic-m1e7" not in {item["run_slug"] for item in body["unlinked_runs"]}


def test_a_created_requirement_is_queued_on_define(ws: Path) -> None:
    append_event(ws, "alpha:M1E1", type="requirement.created", actor=_ACTOR)
    code, body = _get(ws)
    assert code == 200
    queues = {node["id"]: node["queue"] for node in body["nodes"]}
    assert queues["define"] == [
        {
            "key": "alpha:M1E1",
            "title": "Capture the onboarding outcome",
            "repo": "alpha",
            "epic_id": "M1E1",
            "retries": 0,
            "failed": False,
        }
    ]
    assert all(queue == [] for node_id, queue in queues.items() if node_id != "define")


def test_an_unreadable_repository_is_omitted(ws: Path) -> None:
    append_event(ws, "alpha:M1E1", type="requirement.created", actor=_ACTOR)
    append_event(ws, "beta:M1E3", type="requirement.created", actor=_ACTOR)

    def access_for(repo: str) -> RepoAccess:
        readable = repo == "alpha"
        return RepoAccess(readable, False, "" if readable else "denied", _ACTOR)

    _code, body = _get(ws, access_for=access_for)
    queued = [item["key"] for node in body["nodes"] for item in node["queue"]]
    assert queued == ["alpha:M1E1"]
    assert all(item["repo"] != "beta" for item in body["unlinked_runs"])


def test_the_process_route_is_dispatched_before_the_agents_prefix() -> None:
    text = (Path(__file__).resolve().parents[1] / "lenses" / "serve.py").read_text(encoding="utf-8")
    process_at = text.index('path == "/api/agents/process"')
    prefix_at = text.index('path.startswith("/api/agents")')
    assert process_at < prefix_at


def test_other_paths_are_not_handled(ws: Path) -> None:
    sent, send = _capture()
    for path in ("/api/requirements", "/api/agents"):
        assert (
            handle_process_get(
                workspace_root=ws,
                path=path,
                send_json=send,
            )
            is False
        )
    assert sent == []
