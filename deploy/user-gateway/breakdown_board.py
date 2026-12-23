"""Browse a project WBS from milestones on the left to tasks on the right."""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

_REPO_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$")
_MILESTONE_RE = re.compile(r"(?i)^milestone:\s*(M\d+)\b\s*[—-]\s*(.+)$")
_EPIC_RE = re.compile(r"(?i)^epic:\s*(M\d+E\d+)\b\s*[—-]\s*(.+)$")
_HEADING_RE = re.compile(r"^(#{2,6})\s+(.+?)\s*$")
_ID_RE = re.compile(r"\b(M\d+E\d+S\d+(?:T\d+)?)\b")


def _esc(value: object) -> str:
    return html.escape(str(value or ""), quote=True)


def safe_repo(name: str) -> str:
    text = (name or "").strip()
    return text if _REPO_RE.match(text) else ""


def wbs_file(workspace: Path, repo: str) -> Path | None:
    repo = safe_repo(repo)
    if not repo:
        return None
    for base in (workspace / repo, workspace / "Code" / repo):
        path = base / "docs" / "requirements" / "WBS.md"
        if path.is_file():
            return path
    return None


def repos_with_wbs(workspace: Path) -> list[str]:
    found: list[str] = []
    if not workspace.is_dir():
        return found
    seen: set[str] = set()
    for base in (workspace, workspace / "Code"):
        if not base.is_dir():
            continue
        for child in sorted(base.iterdir(), key=lambda p: p.name.lower()):
            if not child.is_dir() or child.name.startswith("."):
                continue
            if child.name in seen:
                continue
            if (child / "docs" / "requirements" / "WBS.md").is_file():
                seen.add(child.name)
                found.append(child.name)
    return found


def _cells(line: str) -> list[str]:
    parts = [part.strip() for part in line.strip().strip("|").split("|")]
    return parts


def _header_index(header: list[str], *names: str) -> int | None:
    norm = [re.sub(r"\s+", " ", cell.lower()) for cell in header]
    for i, cell in enumerate(norm):
        for name in names:
            if name in cell:
                return i
    return None


def parse_wbs(text: str) -> dict:
    milestones: dict[str, dict] = {}
    epics: list[dict] = []
    stories: list[dict] = []
    tasks: list[dict] = []
    current_milestone = ""
    current_epic = ""
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        heading = _HEADING_RE.match(lines[i])
        if heading:
            title = heading.group(2).strip()
            milestone = _MILESTONE_RE.match(title)
            epic = _EPIC_RE.match(title)
            if milestone:
                current_milestone = milestone.group(1).upper()
                milestones.setdefault(
                    current_milestone,
                    {"id": current_milestone, "title": milestone.group(2).strip()},
                )
                current_epic = ""
            elif epic:
                current_epic = epic.group(1).upper()
                if not current_milestone:
                    current_milestone = re.match(r"M\d+", current_epic).group(0)  # type: ignore[union-attr]
                    milestones.setdefault(
                        current_milestone,
                        {"id": current_milestone, "title": "Requirements"},
                    )
                epics.append(
                    {
                        "id": current_epic,
                        "title": epic.group(2).strip(),
                        "milestone": current_milestone,
                    }
                )
            i += 1
            continue
        if lines[i].strip().startswith("|"):
            block: list[str] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                block.append(lines[i])
                i += 1
            if len(block) >= 3:
                header = _cells(block[0])
                kind = " ".join(header).lower()
                if "task id" in kind or kind.startswith("task"):
                    _take_tasks(header, block[2:], current_epic, tasks)
                elif "story id" in kind or "story" in kind:
                    _take_stories(header, block[2:], current_epic, stories)
            continue
        i += 1
    if not milestones and epics:
        milestones["M0"] = {"id": "M0", "title": "Requirements"}
    return {
        "milestones": list(milestones.values()),
        "epics": epics,
        "stories": stories,
        "tasks": tasks,
    }


def _cell(row: list[str], index: int | None) -> str:
    if index is None or index >= len(row):
        return ""
    return re.sub(r"\*+", "", row[index]).strip()


def _take_stories(header: list[str], rows: list[str], epic: str, out: list[dict]) -> None:
    id_at = _header_index(header, "story id", "story")
    title_at = _header_index(header, "story")
    if title_at == id_at:
        title_at = 1 if len(header) > 1 else None
    accept_at = _header_index(header, "acceptance")
    quality_at = _header_index(header, "quality")
    decision_at = _header_index(header, "decision")
    for raw in rows:
        if set(raw.replace("|", "").strip()) <= {"-", ":", " "}:
            continue
        row = _cells(raw)
        found = _ID_RE.search(_cell(row, id_at if id_at is not None else 0))
        if not found or "T" in found.group(1).split("S")[-1]:
            continue
        out.append(
            {
                "id": found.group(1).upper(),
                "title": _cell(row, title_at),
                "epic": epic,
                "acceptance": _cell(row, accept_at),
                "quality": _cell(row, quality_at).lower(),
                "decision": _cell(row, decision_at).lower(),
            }
        )


def _take_tasks(header: list[str], rows: list[str], epic: str, out: list[dict]) -> None:
    id_at = _header_index(header, "task id", "task")
    title_at = _header_index(header, "title", "task")
    if title_at == id_at:
        title_at = 1 if len(header) > 1 else None
    story_at = _header_index(header, "story")
    for raw in rows:
        if set(raw.replace("|", "").strip()) <= {"-", ":", " "}:
            continue
        row = _cells(raw)
        found = _ID_RE.search(_cell(row, id_at if id_at is not None else 0))
        if not found or "T" not in found.group(1):
            continue
        task_id = found.group(1).upper()
        story = _cell(row, story_at)
        story_id = ""
        story_hit = _ID_RE.search(story)
        if story_hit:
            story_id = story_hit.group(1).upper()
        if not story_id:
            story_id = re.sub(r"T\d+$", "", task_id)
        out.append(
            {
                "id": task_id,
                "title": _cell(row, title_at),
                "story": story_id,
                "epic": epic,
            }
        )


def render_board(workspace: Path, repo: str) -> str:
    repo = safe_repo(repo)
    choices = repos_with_wbs(workspace)
    if not repo:
        return _chooser(choices)
    path = wbs_file(workspace, repo)
    if path is None:
        return _chooser(choices, missing=repo)
    board = parse_wbs(path.read_text(encoding="utf-8"))
    payload = json.dumps(board).replace("<", "\\u003c")
    return _board_page(repo, payload, len(board["tasks"]))


def _chooser(repos: list[str], missing: str = "") -> str:
    items = "".join(
        f'<li><a href="/wizards/breakdown?repo={_esc(name)}">{_esc(name)}</a></li>'
        for name in repos
    ) or "<li>No project has a requirements file yet.</li>"
    note = f"<p>No requirements file for {_esc(missing)}.</p>" if missing else ""
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Requirements board</title>
<style>
body {{ margin:0; font:16px/1.45 Georgia, serif; background:#f4f1ea; color:#1c1915; }}
main {{ max-width:40rem; margin:3rem auto; padding:1.5rem; background:#fff; border:1px solid #ddd; }}
</style></head><body><main>
<h1>Requirements board</h1>
{note}
<p>Choose a project. The board reads <code>docs/requirements/WBS.md</code>.</p>
<ul>{items}</ul>
<p><a href="/studio/projects">All projects</a></p>
</main></body></html>"""


def _board_page(repo: str, payload: str, task_count: int) -> str:
    task_note = (
        "Tasks are listed in the requirements file."
        if task_count
        else "This project has no task rows yet. The right column stays empty until a story lists tasks."
    )
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Requirements — {_esc(repo)}</title>
<style>
body {{ margin:0; font:15px/1.4 system-ui, sans-serif; background:#f4f1ea; color:#1c1915; }}
header {{ padding:1rem 1.25rem 0; }}
header p {{ margin:.35rem 0 0; color:#5c564c; }}
.board {{ display:grid; grid-template-columns:repeat(4, minmax(14rem, 1fr)); gap:.75rem; padding:1rem 1.25rem 2rem; }}
section {{ background:#fff; border:1px solid #e0dbd2; min-height:16rem; }}
section h2 {{ margin:0; padding:.7rem .8rem; font-size:1rem; border-bottom:1px solid #e0dbd2; }}
.cards {{ display:flex; flex-direction:column; gap:.45rem; padding:.7rem; }}
button.card {{ text-align:left; font:inherit; background:#f7f5f1; border:1px solid #e0dbd2; padding:.55rem .65rem; cursor:pointer; }}
button.card strong {{ display:block; }}
button.card span {{ display:block; color:#5c564c; margin-top:.2rem; }}
button.card.on {{ background:#1c1915; color:#fff; border-color:#1c1915; }}
button.card.on span {{ color:#d9d3c7; }}
.empty {{ margin:0; padding:.2rem; color:#5c564c; }}
</style></head><body>
<header>
<h1>Requirements — {_esc(repo)}</h1>
<p>Milestones on the left, tasks on the right. Select a card to narrow the columns to its right. { _esc(task_note) }</p>
<p><a href="/studio/projects/{_esc(repo)}/">Project</a> · <a href="/wbs/view?repo={_esc(repo)}&amp;p={_esc(repo)}/docs/requirements/WBS.md&amp;wbs_p={_esc(repo)}/docs/requirements/WBS.md">Requirements file</a> · <a href="/wizards/breakdown">Other projects</a></p>
</header>
<div class="board" id="board"></div>
<script id="board-data" type="application/json">{payload}</script>
<script>
const data = JSON.parse(document.getElementById("board-data").textContent);
const state = {{ milestone: "", epic: "", story: "" }};
function belongs(item) {{
  if (state.milestone && item.milestone && item.milestone !== state.milestone) return false;
  if (state.epic && item.epic && item.epic !== state.epic) return false;
  if (state.story && item.story && item.story !== state.story) return false;
  return true;
}}
function esc(value) {{
  return String(value || "").replace(/[&<>"]/g, (ch) => ({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}}[ch]));
}}
function cards(nodes, key) {{
  if (!nodes.length) return '<p class="empty">Nothing in this column for the current selection.</p>';
  return nodes.map((node) => {{
    const on = state[key] === node.id ? " on" : "";
    const extra = [node.quality, node.decision].filter(Boolean).join(" · ");
    return '<button type="button" class="card' + on + '" data-key="' + key + '" data-id="' + esc(node.id) + '"><strong>' + esc(node.id) + '</strong>' + esc(node.title) + (extra ? '<span>' + esc(extra) + '</span>' : '') + '</button>';
  }}).join("");
}}
function draw() {{
  const epics = data.epics.filter((item) => !state.milestone || item.milestone === state.milestone);
  const epicIds = new Set(epics.map((item) => item.id));
  const stories = data.stories.filter((item) => (!state.milestone || epicIds.has(item.epic)) && (!state.epic || item.epic === state.epic));
  const storyIds = new Set(stories.map((item) => item.id));
  const tasks = data.tasks.filter((item) => storyIds.has(item.story) && (!state.story || item.story === state.story));
  document.getElementById("board").innerHTML = [
    ["Milestones", data.milestones, "milestone"],
    ["Epics", epics, "epic"],
    ["Stories", stories, "story"],
    ["Tasks", tasks, "task"],
  ].map(([label, nodes, key]) => '<section><h2>' + label + '</h2><div class="cards">' + cards(nodes, key) + '</div></section>').join("");
  document.querySelectorAll("button.card").forEach((button) => {{
    button.addEventListener("click", () => {{
      const key = button.dataset.key;
      const id = button.dataset.id;
      if (key === "task") return;
      state[key] = state[key] === id ? "" : id;
      if (key === "milestone") {{ state.epic = ""; state.story = ""; }}
      if (key === "epic") state.story = "";
      draw();
    }});
  }});
}}
draw();
</script>
</body></html>"""
