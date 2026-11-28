"""Astra drafts a requirement without writing the workspace."""

from __future__ import annotations

from pathlib import Path

from lenses.requirements.access import open_access
from lenses.requirements.draft import ASTRA_MODEL, NOT_RETURNED, draft_requirement
from lenses.requirements.mutations import handle_requirements_post

_WBS = b"# Alpha\n\n## Milestone M1\n"


def _workspace(tmp_path: Path) -> tuple[Path, Path]:
    wbs = tmp_path / "alpha" / "docs" / "requirements" / "WBS.md"
    wbs.parent.mkdir(parents=True)
    wbs.write_bytes(_WBS)
    return tmp_path, wbs


def test_a_model_reply_becomes_an_outcome_and_criteria(tmp_path: Path) -> None:
    seen: dict[str, str] = {}

    def complete(workspace_root: Path, message: str) -> str:
        seen["root"] = str(workspace_root)
        seen["message"] = message
        return (
            '{"outcome":"A person can open the analytics page.",'
            '"criteria":["The page names the model.","The page shows the latest run."]}'
        )

    result = draft_requirement(tmp_path, title="Building Analytics Page", complete=complete)

    assert result == {
        "ok": True,
        "outcome": "A person can open the analytics page.",
        "criteria": ["The page names the model.", "The page shows the latest run."],
    }
    assert seen["root"] == str(tmp_path)
    assert "Building Analytics Page" in seen["message"]
    assert ASTRA_MODEL == "chatgpt-6-astra-medium"


def test_an_open_webui_base_asks_astra_on_the_chat_path(tmp_path: Path, monkeypatch) -> None:
    local = tmp_path / ".lenses-local"
    local.mkdir()
    (local / "llm-settings.json").write_text(
        '{"openai_compatible_base_url":"https://webui.example/api","keys":{"openai_compatible":"test-key"}}',
        encoding="utf-8",
    )
    seen: dict = {}

    def post(url, payload, headers, timeout):
        seen["url"] = url
        seen["model"] = payload["model"]
        seen["auth"] = headers.get("Authorization")
        return {
            "choices": [
                {
                    "message": {
                        "content": (
                            '{"outcome":"A person can open the analytics page.",'
                            '"criteria":["The page names the model."]}'
                        )
                    }
                }
            ]
        }

    monkeypatch.setattr("lenses.llm_http.http_post_json", post)
    result = draft_requirement(tmp_path, title="Building Analytics Page")

    assert seen["url"] == "https://webui.example/api/chat/completions"
    assert seen["model"] == ASTRA_MODEL
    assert seen["auth"] == "Bearer test-key"
    assert result["ok"] is True
    assert result["criteria"] == ["The page names the model."]


def test_a_reply_that_is_not_json_is_not_a_draft(tmp_path: Path) -> None:
    result = draft_requirement(
        tmp_path,
        title="Building Analytics Page",
        complete=lambda _root, _message: "Here is a draft.",
    )

    assert result == {"ok": False, "error": "draft_not_returned", "detail": NOT_RETURNED}


def test_the_draft_route_does_not_change_the_wbs(tmp_path: Path, monkeypatch) -> None:
    ws, wbs = _workspace(tmp_path)
    monkeypatch.setattr(
        "lenses.requirements.draft.draft_requirement",
        lambda workspace_root, title: {
            "ok": True,
            "outcome": "A person can open the analytics page.",
            "criteria": ["The page names the model."],
        },
    )
    sent: dict = {}

    def send(status: int, payload: dict, extra_headers: dict | None = None) -> None:
        sent["row"] = (status, payload)

    handled = handle_requirements_post(
        workspace_root=ws,
        post_path="/api/requirements/draft",
        body={"repo": "alpha", "title": "Building Analytics Page"},
        idempotency_key=None,
        access_for=open_access(),
        client_allowed=True,
        send_json=send,
    )

    assert handled is True
    assert sent["row"][0] == 200
    assert sent["row"][1]["ok"] is True
    assert wbs.read_bytes() == _WBS
    assert not (ws / ".lenses-local").exists()
