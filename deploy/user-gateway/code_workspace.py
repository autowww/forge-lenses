"""Tenant ~/Code wizard: path jail, GitHub clone URLs, and allowlisted git argv."""

from __future__ import annotations

import base64
import hashlib
import html
import json
import os
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable
from urllib.parse import unquote


@dataclass
class WizardResult:
    status: int = 200
    title: str = "Setup wizards"
    body: str = ""
    location: str = ""


def _esc(value: object) -> str:
    return html.escape(str(value or ""), quote=True)


def _note(query: str, fallback: str = "") -> str:
    params = urllib.parse.parse_qs(query)
    text = (params.get("msg") or [""])[0] or fallback
    if (params.get("saved") or [""])[0] == "1" and not text:
        text = "Saved."
    if not text:
        return ""
    return f'<p class="note">{_esc(text)}</p>'


def _redirect(path: str, app_origin: str, message: str = "") -> WizardResult:
    query = "?saved=1" if not message else "?msg=" + urllib.parse.quote(message)
    return WizardResult(status=302, location=f"{app_origin}{path}{query}")

CODE_CONTAINER_ROOT = "/workspace/Code"
_GITHUB_HTTPS = re.compile(
    r"^https://github\.com/(?P<owner>[A-Za-z0-9_.-]+)/(?P<repo>[A-Za-z0-9_.-]+?)(?:\.git)?/?$",
    re.I,
)
_REPO_DIR_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,98}[A-Za-z0-9]$|^[A-Za-z0-9]$")
_BRANCH_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/\-]*$")


GitExec = Callable[[list[str], str], tuple[int, str, str]]


@dataclass(frozen=True)
class RepoRow:
    name: str
    branch: str
    status_line: str
    changed: int


@dataclass(frozen=True)
class GithubRepoChoice:
    full_name: str
    name: str
    private: bool
    description: str
    updated_at: str = ""


@dataclass(frozen=True)
class GithubAccount:
    login: str
    name: str
    avatar_url: str


ACCESSIBLE_REPOS_URL = (
    "https://api.github.com/user/repos?per_page=100&sort=updated"
    "&affiliation=owner,collaborator,organization_member"
)
_MAX_REPO_PAGES = 8
_MAX_CLONE_BATCH = 100
_NEXT_LINK = re.compile(r"<([^>]+)>;\s*rel=\"next\"")


def host_code_dir(state_dir: Path, email: str) -> Path:
    digest = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:16]
    return state_dir / "workspaces" / digest / "Code"


def _token_path(state_dir: Path, email: str) -> Path:
    digest = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()
    return state_dir / "tenant-github-tokens" / digest


def github_token_is_set(state_dir: Path, email: str) -> bool:
    return _token_path(state_dir, email).is_file()


def store_github_token(state_dir: Path, email: str, token: str) -> str:
    secret = token.strip()
    if not secret:
        return ""
    path = _token_path(state_dir, email)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, secret.encode("utf-8"))
    finally:
        os.close(fd)
    os.chmod(path, 0o600)
    return ""


def read_github_token(state_dir: Path, email: str) -> str:
    path = _token_path(state_dir, email)
    if not path.is_file():
        return ""
    try:
        return path.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def parse_repo_pick(pick: str) -> tuple[str, str, str]:
    """owner/repo → canonical clone URL."""
    text = pick.strip()
    if text.count("/") != 1:
        return "", "", ""
    owner, repo = text.split("/", 1)
    if not _owner_ok(owner) or not _repo_dir_ok(repo):
        return "", "", ""
    return f"https://github.com/{owner}/{repo}.git", owner, repo


def _owner_ok(name: str) -> bool:
    return bool(name) and ".." not in name and "/" not in name and bool(_REPO_DIR_RE.fullmatch(name))


def _github_headers(token: str) -> dict[str, str]:
    headers = {"User-Agent": "forge-lenses-gateway", "Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def github_link_next(header: str) -> str:
    for part in (header or "").split(","):
        match = _NEXT_LINK.search(part.strip())
        if not match:
            continue
        url = match.group(1).strip()
        if url.startswith("https://api.github.com/"):
            return url
    return ""


def _fetch_github_json(url: str, token: str) -> tuple[list[Any] | dict[str, Any] | None, str, str]:
    req = urllib.request.Request(url, headers=_github_headers(token))
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            nxt = github_link_next(resp.headers.get("Link") or "")
            return json.loads(resp.read().decode("utf-8")), "", nxt
    except urllib.error.HTTPError as exc:
        if exc.code == 401:
            return None, "GitHub rejected this token. Save a token that can list your repositories.", ""
        if exc.code == 403:
            return None, "GitHub refused the repository list. Check the token or try again shortly.", ""
        if exc.code == 404:
            return None, "", ""
        return None, "GitHub did not return the repository list.", ""
    except (OSError, json.JSONDecodeError, ValueError):
        return None, "GitHub did not return the repository list.", ""


def _normalize_github_repos(raw: Any) -> list[GithubRepoChoice]:
    if not isinstance(raw, list):
        return []
    out: list[GithubRepoChoice] = []
    for row in raw:
        if not isinstance(row, dict):
            continue
        full = str(row.get("full_name") or "").strip()
        name = str(row.get("name") or "").strip()
        if not full or "/" not in full or not _repo_dir_ok(name):
            continue
        owner = full.split("/", 1)[0]
        if not _owner_ok(owner):
            continue
        desc = str(row.get("description") or "").replace("\n", " ").strip()
        updated = str(row.get("updated_at") or row.get("pushed_at") or "")
        out.append(
            GithubRepoChoice(
                full_name=full,
                name=name,
                private=bool(row.get("private")),
                description=desc[:160],
                updated_at=updated[:25],
            )
        )
    return out


def fetch_github_account(token: str) -> tuple[GithubAccount | None, str]:
    if not token.strip():
        return None, ""
    raw, err, _nxt = _fetch_github_json("https://api.github.com/user", token)
    if err:
        return None, err
    if not isinstance(raw, dict):
        return None, "GitHub did not confirm this token."
    login = str(raw.get("login") or "").strip()
    if not _owner_ok(login):
        return None, "GitHub did not confirm this token."
    name = str(raw.get("name") or "").replace("\n", " ").strip()[:80]
    avatar = str(raw.get("avatar_url") or "")
    if not avatar.startswith("https://avatars.githubusercontent.com/"):
        avatar = ""
    return GithubAccount(login=login, name=name, avatar_url=avatar), ""


def fetch_accessible_repos(token: str) -> tuple[list[GithubRepoChoice], str, bool]:
    """Repositories this token can access: owner, collaborator, and organization member."""
    if not token.strip():
        return [], "Save a GitHub token to see the repositories this account can access.", False
    url = ACCESSIBLE_REPOS_URL
    merged: dict[str, GithubRepoChoice] = {}
    truncated = False
    for page in range(_MAX_REPO_PAGES):
        raw, err, nxt = _fetch_github_json(url, token)
        if err and not merged:
            return [], err, False
        for row in _normalize_github_repos(raw):
            merged[row.full_name] = row
        if not nxt:
            break
        url = nxt
        if page == _MAX_REPO_PAGES - 1:
            truncated = True
    rows = sorted(merged.values(), key=lambda r: r.updated_at, reverse=True)
    if not rows:
        return [], "This GitHub account has no repositories you can access.", False
    return rows, "", truncated


def fetch_github_repo_choices(github_login: str, token: str = "") -> tuple[list[GithubRepoChoice], str]:
    """Backward-compatible wrapper. The catalog is the token's accessible repos."""
    del github_login
    rows, err, _truncated = fetch_accessible_repos(token)
    return rows, err


def split_repo_picks(raw: str, limit: int = _MAX_CLONE_BATCH) -> tuple[list[str], int]:
    seen: list[str] = []
    for part in raw.replace(",", "\n").splitlines():
        text = part.strip()
        if text and text not in seen:
            seen.append(text)
    cap = max(1, limit)
    return seen[:cap], max(0, len(seen) - cap)


def parse_github_clone_url(url: str) -> tuple[str, str, str]:
    """Return (canonical_https_url, owner, repo_name) or empty strings."""
    text = url.strip()
    if not text:
        return "", "", ""
    if not _GITHUB_HTTPS.fullmatch(text):
        return "", "", ""
    m = _GITHUB_HTTPS.fullmatch(text)
    if not m:
        return "", "", ""
    owner = m.group("owner")
    repo = m.group("repo")
    if not _repo_dir_ok(repo):
        return "", "", ""
    canonical = f"https://github.com/{owner}/{repo}.git"
    return canonical, owner, repo


def _repo_dir_ok(name: str) -> bool:
    if not name or ".." in name or "/" in name or "\\" in name:
        return False
    return bool(_REPO_DIR_RE.fullmatch(name))


def repo_container_path(repo: str) -> str:
    if not _repo_dir_ok(repo):
        return ""
    return f"{CODE_CONTAINER_ROOT}/{repo}"


def validate_repo_slug(slug: str) -> str:
    text = unquote(slug.strip()).strip("/")
    if not _repo_dir_ok(text):
        return ""
    return text


def validate_branch_name(name: str) -> str:
    text = name.strip()
    if not text or ".." in text or len(text) > 200:
        return ""
    if not _BRANCH_RE.fullmatch(text):
        return ""
    return text


def scan_repos(host_code: Path) -> list[str]:
    if not host_code.is_dir():
        return []
    out: list[str] = []
    for child in host_code.iterdir():
        if child.is_dir() and (child / ".git").is_dir() and _repo_dir_ok(child.name):
            out.append(child.name)
    return sorted(out)


def publish_code_repos(workspace: Path) -> int:
    """Expose ~/Code clones at the workspace root.

    Studio lists only the immediate children of the workspace, and the
    container runs git as root. Symlinks make each clone a root-level
    project, and safe.directory lets that git process read them.
    """
    code = workspace / "Code"
    linked = 0
    if code.is_dir():
        for child in code.iterdir():
            if not child.is_dir() or child.name.startswith(".") or not _repo_dir_ok(child.name):
                continue
            if not (child / ".git").is_dir():
                continue
            link = workspace / child.name
            if link.is_symlink() or link.exists():
                continue
            link.symlink_to(Path("Code") / child.name)
            linked += 1
    _ensure_studio_git_safe(workspace)
    _ignore_code_bucket(workspace)
    return linked


def _ensure_studio_git_safe(workspace: Path) -> None:
    local = workspace / ".lenses-local"
    try:
        local.mkdir(parents=True, exist_ok=True)
        local.chmod(local.stat().st_mode | 0o002)
    except OSError:
        pass
    path = workspace / ".gitconfig"
    try:
        text = path.read_text(encoding="utf-8") if path.is_file() else ""
    except OSError:
        return
    if "directory = *" in text or "directory=*" in text.replace(" ", ""):
        return
    path.write_text(text.rstrip() + "\n[safe]\n\tdirectory = *\n", encoding="utf-8")


def _ignore_code_bucket(workspace: Path) -> None:
    path = workspace / "lenses-workspace-registry.json"
    data: dict[str, Any] = {}
    if path.is_file():
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raw = {}
        if isinstance(raw, dict):
            data = raw
    ignore = [str(item) for item in data.get("ignore_paths") or []]
    if "Code" in ignore:
        return
    ignore.append("Code")
    data["ignore_paths"] = ignore
    path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def docker_exec_git_cmd(
    container: str,
    argv: list[str],
    workdir: str,
    *,
    user: str = "",
    token: str = "",
) -> list[str]:
    """Build a git exec. ``user`` is the host uid that owns the workspace volume.

    The tenant container drops every capability, including bypassing file
    permissions, so git must run as that owner or it cannot create clones.
    """
    cmd = ["docker", "exec"]
    if user:
        cmd.extend(["-u", user])
    cmd.extend(["-e", "GIT_TERMINAL_PROMPT=0"])
    if workdir:
        cmd.extend(["-w", workdir])
    git_argv = list(argv)
    if token:
        basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        git_argv = ["-c", f"http.extraHeader=Authorization: Basic {basic}", *git_argv]
    cmd.extend([container, "git", *git_argv])
    return cmd


def argv_clone(url: str, repo_name: str) -> tuple[list[str], str] | tuple[None, str]:
    canonical, _owner, repo = parse_github_clone_url(url)
    if not canonical:
        return None, "Use https://github.com/owner/repo.git only."
    if repo_name and repo_name != repo:
        return None, "Checkout folder must match the repository name."
    target = repo_name or repo
    if not _repo_dir_ok(target):
        return None, "Invalid repository folder name."
    return (["clone", canonical, target], CODE_CONTAINER_ROOT)


def argv_status(repo: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path:
        return None, "Unknown repository."
    return (["-C", path, "status", "--porcelain=v1", "-b"], "")


def argv_branch_list(repo: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path:
        return None, "Unknown repository."
    return (["-C", path, "branch", "-a", "--no-color"], "")


def argv_checkout(repo: str, branch: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    br = validate_branch_name(branch)
    if not path:
        return None, "Unknown repository."
    if not br:
        return None, "Invalid branch name."
    return (["-C", path, "checkout", br], "")


def argv_pull(repo: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path:
        return None, "Unknown repository."
    return (["-C", path, "pull", "--ff-only"], "")


def argv_commit(repo: str, message: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    msg = message.strip()
    if not path:
        return None, "Unknown repository."
    if not msg:
        return None, "Commit message is required."
    if len(msg) > 4000:
        return None, "Commit message is too long."
    return (["-C", path, "commit", "-a", "-m", msg], "")


def argv_add_all(repo: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path:
        return None, "Unknown repository."
    return (["-C", path, "add", "-A"], "")


def argv_push(repo: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path:
        return None, "Unknown repository."
    return (["-C", path, "push"], "")


def argv_config_user_name(repo: str, name: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path or not name.strip():
        return None, "Set GitHub profile first."
    return (["-C", path, "config", "user.name", name.strip()], "")


def argv_config_user_email(repo: str, email: str) -> tuple[list[str], str] | tuple[None, str]:
    path = repo_container_path(repo)
    if not path or "@" not in email:
        return None, "Sign-in email is required for commits."
    return (["-C", path, "config", "user.email", email.strip().lower()], "")


def parse_status_branch(stdout: str) -> tuple[str, int]:
    branch = ""
    changed = 0
    for line in stdout.splitlines():
        if line.startswith("## "):
            branch = line[3:].split("...")[0].strip()
            continue
        if line.strip():
            changed += 1
    return branch, changed


def summarize_repo(exec_git: GitExec, repo: str) -> RepoRow:
    argv, _ = argv_status(repo)
    if not argv:
        return RepoRow(repo, "", "error", 0)
    _rc, out, err = exec_git(argv, "")
    branch, changed = parse_status_branch(out)
    if not branch and err:
        status_line = err.strip()[:120] or "git error"
    elif changed:
        status_line = f"{changed} changed file(s)"
    else:
        status_line = "clean"
    return RepoRow(repo, branch or "?", status_line, changed)


def _code_nav() -> str:
    return (
        '<p><a href="/wizards">All wizards</a> · <a href="/wizards/code">Code workspace</a> · '
        '<a href="/account">GitHub profile</a> · <a href="/setup">Connected apps</a> · '
        '<a href="/studio/">Open Lenses</a></p>'
    )


_CATALOG_STYLE = """
<style>
.account { display:flex; gap:.85rem; align-items:center; margin:1rem 0; }
.account img, .avatar { width:3rem; height:3rem; border-radius:50%; object-fit:cover; background:#1c1915; color:#fff; display:grid; place-items:center; font-weight:700; }
.account strong { display:block; font-size:1.15rem; }
.muted { color:#5c564c; }
.catalog { border:1px solid #e6e1d6; background:#faf9f7; padding:1rem 1rem 1.1rem; margin:1rem 0 1.5rem; }
.catalog h2 { margin:.1rem 0 .4rem; }
.toolbar { display:flex; flex-wrap:wrap; gap:.5rem; margin:.7rem 0; }
.toolbar input, .toolbar select, .catalog input[type=password] { font:inherit; padding:.4rem .5rem; }
.toolbar input[type=search] { flex:1 1 14rem; }
.repo-list { max-height:28rem; overflow:auto; background:#fff; border:1px solid #e6e1d6; }
.repo { display:grid; grid-template-columns:1.4rem 1fr; gap:.1rem .65rem; padding:.6rem .75rem; border-bottom:1px solid #eee; cursor:pointer; }
.repo-name { font-weight:700; }
.badge { font-size:.75rem; border:1px solid #ddd; padding:0 .35rem; margin-left:.35rem; background:#fff; }
.badge.in { background:#e7f0e4; }
.desc { grid-column:2; color:#5c564c; }
.select-actions { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin:.35rem 0; }
.select-actions button { margin-top:0; background:#fff; color:#1c1915; border:1px solid #c8c2b4; padding:.35rem .7rem; }
</style>
"""

_CATALOG_SCRIPT = """
<script>
(function () {
  var q = document.getElementById("repo-q");
  var owner = document.getElementById("repo-owner");
  var vis = document.getElementById("repo-vis");
  var place = document.getElementById("repo-place");
  var rows = Array.prototype.slice.call(document.querySelectorAll(".repo"));
  var count = document.getElementById("repo-count");
  var selectAll = document.getElementById("repo-select-all");
  var deselectAll = document.getElementById("repo-deselect-all");
  function boxOf(row) { return row.querySelector("input[type=checkbox]"); }
  function tally() {
    var shown = 0;
    var selected = 0;
    rows.forEach(function (row) {
      if (row.hidden) return;
      shown += 1;
      var box = boxOf(row);
      if (box && box.checked && !box.disabled) selected += 1;
    });
    if (count) count.textContent = shown + " shown, " + selected + " selected";
  }
  function apply() {
    var query = (q && q.value || "").trim().toLowerCase();
    var own = owner ? owner.value : "";
    var visibility = vis ? vis.value : "";
    var where = place ? place.value : "available";
    rows.forEach(function (row) {
      var name = (row.getAttribute("data-name") || "").toLowerCase();
      var ok = !query || name.indexOf(query) !== -1;
      if (own && row.getAttribute("data-owner") !== own) ok = false;
      if (visibility === "private" && row.getAttribute("data-private") !== "1") ok = false;
      if (visibility === "public" && row.getAttribute("data-private") === "1") ok = false;
      var inCode = row.getAttribute("data-in-code") === "1";
      if (where === "available" && inCode) ok = false;
      if (where === "in" && !inCode) ok = false;
      row.hidden = !ok;
    });
    tally();
  }
  function setVisible(checked) {
    rows.forEach(function (row) {
      if (row.hidden) return;
      var box = boxOf(row);
      if (!box || box.disabled) return;
      box.checked = checked;
    });
    tally();
  }
  if (selectAll) selectAll.addEventListener("click", function () { setVisible(true); });
  if (deselectAll) deselectAll.addEventListener("click", function () { setVisible(false); });
  rows.forEach(function (row) {
    var box = boxOf(row);
    if (box) box.addEventListener("change", tally);
  });
  [q, owner, vis, place].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", apply);
    el.addEventListener("change", apply);
  });
  apply();
})();
</script>
"""


def _token_form(button: str) -> str:
    return f"""
<form method="post" action="/wizards/code/token">
<p><label>GitHub token<br>
<input type="password" name="token" autocomplete="off" placeholder="ghp_…" required style="width:min(100%,24rem)"></label></p>
<p><button type="submit">{_esc(button)}</button></p>
</form>
"""


def _account_html(account: GithubAccount) -> str:
    href = f"https://github.com/{urllib.parse.quote(account.login)}"
    if account.avatar_url:
        face = f'<img src="{_esc(account.avatar_url)}" alt="">'
    else:
        face = f'<div class="avatar" aria-hidden="true">{_esc(account.login[:1].upper())}</div>'
    name = f'<span class="muted">{_esc(account.name)}</span>' if account.name else ""
    return f"""
<div class="account">
{face}
<div>
<strong>{_esc(account.login)}</strong>
{name}
<div><a href="{_esc(href)}">GitHub profile</a></div>
</div>
</div>
"""


def _catalog_browser(choices: list[GithubRepoChoice], local_names: set[str], truncated: bool) -> str:
    owners = sorted({c.full_name.split("/", 1)[0] for c in choices})
    owner_opts = '<option value="">All owners</option>' + "".join(
        f'<option value="{_esc(owner)}">{_esc(owner)}</option>' for owner in owners
    )
    items: list[str] = []
    for choice in choices:
        owner = choice.full_name.split("/", 1)[0]
        in_code = choice.name in local_names
        disabled = " disabled" if in_code else ""
        badges = '<span class="badge">Private</span>' if choice.private else '<span class="badge">Public</span>'
        if in_code:
            badges += '<span class="badge in">In Code</span>'
        when = choice.updated_at[:10]
        when_html = f' <span class="muted">{_esc(when)}</span>' if when else ""
        desc = f'<div class="desc">{_esc(choice.description)}</div>' if choice.description else ""
        items.append(
            f'<label class="repo" data-name="{_esc(choice.full_name.lower())}" '
            f'data-owner="{_esc(owner)}" data-private="{"1" if choice.private else "0"}" '
            f'data-in-code="{"1" if in_code else "0"}">'
            f'<input type="checkbox" name="pick" value="{_esc(choice.full_name)}"{disabled}>'
            f'<span><span class="repo-name">{_esc(choice.full_name)}</span>{badges}{when_html}{desc}</span>'
            f"</label>"
        )
    more = ""
    if truncated:
        more = '<p class="note">GitHub has more repositories than this list shows. Search narrows what is loaded.</p>'
    return f"""
<div class="toolbar">
<label>Search <input id="repo-q" type="search" placeholder="owner or repository"></label>
<label>Owner <select id="repo-owner">{owner_opts}</select></label>
<label>Visibility <select id="repo-vis">
<option value="">All</option><option value="private">Private</option><option value="public">Public</option>
</select></label>
<label>Place <select id="repo-place">
<option value="available">Not in Code</option><option value="">All</option><option value="in">In Code</option>
</select></label>
</div>
<form method="post" action="/wizards/code/clone">
<div class="repo-list">{"".join(items)}</div>
<p class="select-actions">
<button type="button" id="repo-select-all">Select all</button>
<button type="button" id="repo-deselect-all">Deselect all</button>
<span class="muted" id="repo-count"></span>
</p>
<p><button type="submit">Add selected to Code</button></p>
</form>
{more}
{_CATALOG_SCRIPT}
"""


def render_code_index(
    repos: list[RepoRow],
    query: str,
    *,
    token_set: bool,
    gh_choices: list[GithubRepoChoice],
    actor_github: str,
    gh_error: str,
    account: GithubAccount | None = None,
    truncated: bool = False,
) -> str:
    del actor_github
    rows = []
    for r in repos:
        rows.append(
            f"<tr><td><a href=\"/wizards/code/{_esc(r.name)}\"><strong>{_esc(r.name)}</strong></a></td>"
            f"<td>{_esc(r.branch)}</td><td>{_esc(r.status_line)}</td></tr>"
        )
    table = (
        "<table><thead><tr><th>Repository</th><th>Branch</th><th>Status</th></tr></thead>"
        f"<tbody>{''.join(rows) or '<tr><td colspan=3>No repositories under ~/Code yet.</td></tr>'}</tbody></table>"
    )
    local = {r.name for r in repos}
    if account and gh_choices:
        catalog = f"""
<section class="catalog" aria-label="Repositories you can access">
<h2>Add to Code</h2>
<p>These are the repositories <strong>{_esc(account.login)}</strong> can access. Select the ones to put in <code>~/Code</code>.</p>
{_account_html(account)}
{_catalog_browser(gh_choices, local, truncated)}
<details><summary>Replace token</summary>{_token_form("Save token")}</details>
</section>
"""
    elif token_set and gh_error:
        who = _account_html(account) if account else ""
        catalog = f"""
<section class="catalog">
<h2>Repositories you can access</h2>
{who}
<p class="note">{_esc(gh_error)}</p>
{_token_form("Save token and reload")}
</section>
"""
    else:
        catalog = f"""
<section class="catalog">
<h2>Repositories you can access</h2>
<p>Save a GitHub token. Lenses then shows the repositories that account can access — ones you own, ones shared with you, and ones in your organizations — and you add them to <code>~/Code</code>.</p>
{_token_form("Show my repositories")}
</section>
"""
    return f"""
<h1>Code workspace</h1>
<p>Choose repositories your GitHub account can access and add them to <code>~/Code</code>.</p>
{_note(query)}
{_CATALOG_STYLE}
{catalog}
<h2>Repositories in ~/Code</h2>
{table}
{_code_nav()}
"""


def render_code_repo(
    repo: str,
    summary: RepoRow,
    branches: str,
    query: str,
    *,
    token_set: bool,
) -> str:
    branch_opts = []
    for line in branches.splitlines():
        line = line.strip()
        if not line:
            continue
        name = line.lstrip("* ").strip()
        if name.startswith("remotes/"):
            name = name.replace("remotes/origin/", "", 1)
        if name.startswith("("):
            continue
        if name and name not in branch_opts:
            branch_opts.append(name)
    current = summary.branch
    option_rows: list[str] = []
    if not branch_opts:
        option_rows.append('<option value="" disabled selected>No branches yet</option>')
    elif current not in branch_opts:
        option_rows.append('<option value="" disabled selected hidden>Choose a branch…</option>')
    for b in branch_opts[:60]:
        sel = " selected" if b == current else ""
        option_rows.append(f'<option value="{_esc(b)}"{sel}>{_esc(b)}</option>')
    options = "".join(option_rows)
    push = ""
    if token_set:
        push = f"""
<form method="post" action="/wizards/code/{_esc(repo)}/push">
<p><button type="submit">Push to origin</button></p>
</form>
"""
    return f"""
<h1>{_esc(repo)}</h1>
<p><a href="/wizards/code">Back to Code workspace</a></p>
{_note(query)}
<p>Branch: <strong>{_esc(summary.branch)}</strong> — {_esc(summary.status_line)}</p>
<h2>Switch branch</h2>
<form method="post" action="/wizards/code/{_esc(repo)}/checkout">
<p><label>Branch
<select name="branch" required style="min-width:min(100%,20rem)">{options}</select></label></p>
<p><button type="submit">Checkout selected branch</button></p>
</form>
<form method="post" action="/wizards/code/{_esc(repo)}/pull">
<p><button type="submit">Pull (ff-only)</button></p>
</form>
<h2>Commit</h2>
<form method="post" action="/wizards/code/{_esc(repo)}/commit">
<p><label>Message <input name="message" style="width:min(100%,28rem)"></label></p>
<p><button type="submit">Commit all changes</button></p>
</form>
{push}
<pre style="background:#f4f1ea;padding:.6rem;overflow:auto;max-height:12rem">{_esc(branches[:4000])}</pre>
{_code_nav()}
"""


_clone_jobs_lock = threading.Lock()
_clone_jobs: dict[str, dict[str, Any]] = {}


def clone_job_snapshot(email: str) -> dict[str, Any] | None:
    with _clone_jobs_lock:
        job = _clone_jobs.get(email.strip().lower())
        if not job:
            return None
        return {"running": bool(job["running"]), "items": [dict(item) for item in job["items"]]}


def begin_clone_job(email: str, picks: list[str], host: Path, exec_git: GitExec) -> str:
    """Clone many repositories off the HTTP request so the proxy does not time out."""
    planned: list[dict[str, str]] = []
    for pick in picks:
        url, _owner, repo = parse_repo_pick(pick)
        if not url:
            url, _owner, repo = parse_github_clone_url(pick)
        if not url or not repo:
            planned.append({"repo": pick, "url": "", "status": "failed", "detail": "not a GitHub repository"})
            continue
        if (host / repo).exists():
            planned.append({"repo": repo, "url": url, "status": "skipped", "detail": "already in Code"})
            continue
        planned.append({"repo": repo, "url": url, "status": "queued", "detail": ""})
    key = email.strip().lower()
    with _clone_jobs_lock:
        current = _clone_jobs.get(key)
        if current and current.get("running"):
            return "busy"
        job: dict[str, Any] = {"running": True, "items": planned}
        _clone_jobs[key] = job

    def run() -> None:
        host.mkdir(parents=True, exist_ok=True)
        for item in planned:
            if item["status"] != "queued":
                continue
            with _clone_jobs_lock:
                item["status"] = "cloning"
            argv, detail = argv_clone(item["url"], "")
            if not argv:
                with _clone_jobs_lock:
                    item["status"] = "failed"
                    item["detail"] = detail or "cannot clone"
                continue
            if (host / item["repo"]).exists():
                with _clone_jobs_lock:
                    item["status"] = "skipped"
                    item["detail"] = "already in Code"
                continue
            rc, _out, gerr = exec_git(argv, detail)
            with _clone_jobs_lock:
                if rc != 0:
                    item["status"] = "failed"
                    item["detail"] = (gerr or "git clone failed")[:160]
                else:
                    item["status"] = "added"
                    item["detail"] = "added"
        with _clone_jobs_lock:
            job["running"] = False
        publish_code_repos(host.parent)

    threading.Thread(target=run, name="code-clone", daemon=True).start()
    return "started"


def render_clone_progress(job: dict[str, Any] | None) -> str:
    if not job:
        return (
            "<h1>Add to Code</h1>"
            "<p>Nothing is being added right now.</p>"
            '<p><a href="/wizards/code">Back to Code workspace</a></p>'
        )
    rows = []
    for item in job["items"]:
        detail = item.get("detail") or ""
        extra = f" — {_esc(detail)}" if detail and detail != "added" else ""
        rows.append(f"<li><strong>{_esc(item.get('repo') or '')}</strong> {_esc(item.get('status') or '')}{extra}</li>")
    refresh = ""
    if job.get("running"):
        refresh = "<script>setTimeout(function(){location.reload()},2500)</script>"
        title = "Adding repositories"
    else:
        title = "Add finished"
    return (
        f"<h1>{title}</h1>"
        f"{refresh}"
        f"<ul>{''.join(rows)}</ul>"
        '<p><a href="/wizards/code">Back to Code workspace</a></p>'
        f"{_code_nav()}"
    )


def dispatch_code(
    *,
    method: str,
    path: str,
    query: str,
    fields: dict[str, str],
    state_dir: Path,
    app_origin: str,
    actor_email: str,
    actor_github: str,
    exec_git: GitExec,
    exec_git_with_token: GitExec,
) -> WizardResult | None:
    route = path.rstrip("/") or "/"
    if route != "/wizards/code" and not route.startswith("/wizards/code/"):
        return None

    if method == "POST" and route == "/wizards/code/token":
        tok = str(fields.get("token") or "")
        if tok.strip():
            err = store_github_token(state_dir, actor_email, tok)
            if err:
                return _redirect("/wizards/code", app_origin, err)
        return _redirect("/wizards/code", app_origin)

    if method == "POST" and route == "/wizards/code/clone":
        picks, skipped = split_repo_picks(str(fields.get("pick") or ""))
        if not picks:
            one = str(fields.get("url") or "").strip()
            if one:
                picks = [one]
        if not picks:
            return _redirect("/wizards/code", app_origin, "Select at least one repository.")
        host = host_code_dir(state_dir, actor_email)
        host.mkdir(parents=True, exist_ok=True)
        if len(picks) > 1:
            state = begin_clone_job(actor_email, picks, host, exec_git_with_token)
            note = "Already adding repositories. This page shows that run." if state == "busy" else ""
            if skipped:
                extra = f"{skipped} more were left for the next add"
                note = f"{note} {extra}".strip()
            return _redirect("/wizards/code/adding", app_origin, note)
        notes: list[str] = []
        added = 0
        for pick in picks:
            url, _owner, repo = parse_repo_pick(pick)
            if not url:
                url, _owner, repo = parse_github_clone_url(pick)
            if not url or not repo:
                notes.append(f"{pick}: not a GitHub repository")
                continue
            if (host / repo).exists():
                notes.append(f"{repo}: already in Code")
                continue
            outcome = argv_clone(url, "")
            argv, detail = outcome
            if not argv:
                notes.append(f"{repo}: {detail or 'cannot clone'}")
                continue
            rc, _out, gerr = exec_git_with_token(argv, detail)
            if rc != 0:
                notes.append(f"{repo}: {(gerr or 'git clone failed')[:120]}")
                continue
            added += 1
            notes.append(f"{repo}: added")
        publish_code_repos(host.parent)
        if skipped:
            notes.append(f"{skipped} more were left for the next add")
        summary = "; ".join(notes)[:500] or f"Added {added}."
        if added == 1 and len(picks) == 1 and notes and notes[0].endswith(": added"):
            return _redirect(f"/wizards/code/{notes[0].split(':', 1)[0]}", app_origin)
        return _redirect("/wizards/code", app_origin, summary)

    if method == "GET" and route == "/wizards/code/adding":
        return WizardResult(
            title="Adding to Code",
            body=_note(query) + render_clone_progress(clone_job_snapshot(actor_email)),
        )

    parts = route[len("/wizards/code") :].strip("/").split("/")
    repo = validate_repo_slug(parts[0]) if parts and parts[0] else ""
    action = parts[1] if len(parts) > 1 else ""

    if method == "POST" and repo and action == "checkout":
        branch = validate_branch_name(str(fields.get("branch") or ""))
        if not branch:
            return _redirect(f"/wizards/code/{repo}", app_origin, "Pick a branch from the list.")
        argv, err = argv_checkout(repo, branch)
        if not argv:
            return _redirect(f"/wizards/code/{repo}", app_origin, err or "Checkout failed.")
        rc, _o, gerr = exec_git(argv, "")
        if rc != 0:
            return _redirect(f"/wizards/code/{repo}", app_origin, (gerr or "checkout failed")[:200])
        return _redirect(f"/wizards/code/{repo}", app_origin)

    if method == "POST" and repo and action == "pull":
        argv, err = argv_pull(repo)
        if not argv:
            return _redirect(f"/wizards/code/{repo}", app_origin, err or "Pull failed.")
        rc, _o, gerr = exec_git(argv, "")
        if rc != 0:
            return _redirect(f"/wizards/code/{repo}", app_origin, (gerr or "pull failed")[:200])
        return _redirect(f"/wizards/code/{repo}", app_origin)

    if method == "POST" and repo and action == "commit":
        name = actor_github or actor_email.split("@")[0]
        for builder, val in ((argv_config_user_name, name), (argv_config_user_email, actor_email)):
            cfg, cerr = builder(repo, val)
            if not cfg:
                return _redirect(f"/wizards/code/{repo}", app_origin, cerr or "Identity not set.")
            exec_git(cfg, "")
        add_argv, _ = argv_add_all(repo)
        if add_argv:
            exec_git(add_argv, "")
        argv, err = argv_commit(repo, str(fields.get("message") or ""))
        if not argv:
            return _redirect(f"/wizards/code/{repo}", app_origin, err or "Commit failed.")
        rc, _o, gerr = exec_git(argv, "")
        if rc != 0:
            return _redirect(f"/wizards/code/{repo}", app_origin, (gerr or "commit failed")[:200])
        return _redirect(f"/wizards/code/{repo}", app_origin)

    if method == "POST" and repo and action == "push":
        if not github_token_is_set(state_dir, actor_email):
            return _redirect(f"/wizards/code/{repo}", app_origin, "Save a GitHub token on the Code workspace page first.")
        argv, err = argv_push(repo)
        if not argv:
            return _redirect(f"/wizards/code/{repo}", app_origin, err or "Push failed.")
        rc, _o, gerr = exec_git_with_token(argv, "")
        if rc != 0:
            return _redirect(f"/wizards/code/{repo}", app_origin, (gerr or "push failed")[:200])
        return _redirect(f"/wizards/code/{repo}", app_origin)

    if method == "GET" and route == "/wizards/code":
        host = host_code_dir(state_dir, actor_email)
        publish_code_repos(host.parent)
        names = scan_repos(host)
        rows = [summarize_repo(exec_git, name) for name in names]
        token = read_github_token(state_dir, actor_email)
        account: GithubAccount | None = None
        gh_choices: list[GithubRepoChoice] = []
        gh_error = ""
        truncated = False
        if token:
            account, gh_error = fetch_github_account(token)
            if account and not gh_error:
                gh_choices, gh_error, truncated = fetch_accessible_repos(token)
        return WizardResult(
            title="Code workspace",
            body=render_code_index(
                rows,
                query,
                token_set=bool(token),
                gh_choices=gh_choices,
                actor_github=actor_github,
                gh_error=gh_error,
                account=account,
                truncated=truncated,
            ),
        )

    if method == "GET" and repo and not action:
        if repo not in scan_repos(host_code_dir(state_dir, actor_email)):
            return WizardResult(status=404, title="Not found", body="<h1>Not found</h1><p>Repository not in ~/Code.</p>")
        bargv, _ = argv_branch_list(repo)
        _brc, branches, _ = exec_git(bargv or ["--version"], "")
        summary = summarize_repo(exec_git, repo)
        return WizardResult(
            title=f"Code · {repo}",
            body=render_code_repo(
                repo,
                summary,
                branches,
                query,
                token_set=github_token_is_set(state_dir, actor_email),
            ),
        )

    return WizardResult(status=404, title="Not found", body="<h1>Not found</h1><p>Unknown Code wizard action.</p>")