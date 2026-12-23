"""Operator wizards: GitHub, Open WebUI browsers, and the system agent."""

from __future__ import annotations

import hashlib
import html
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

DEFAULT_AGENT_EMAIL = "forge@autowww.org"
OPENWEBUI_ORIGIN = "https://webui.forgedc.net"
BROWSERS = ("chrome", "edge")
_BROWSER_LABELS = {"chrome": "Chrome", "edge": "Edge"}
_LOGIN_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
VerifyLogin = Callable[[str], tuple[str, str]]
FetchEvents = Callable[[str], tuple[list[Any], str]]


@dataclass
class WizardResult:
    status: int = 200
    title: str = "Setup wizards"
    body: str = ""
    location: str = ""


def _esc(value: object) -> str:
    return html.escape(str(value or ""), quote=True)


def _email_ok(email: str) -> bool:
    text = email.strip().lower()
    return "@" in text and " " not in text and "/" not in text and len(text) <= 200


def _clean_login(login: str) -> str:
    text = login.strip()
    if not _LOGIN_RE.fullmatch(text):
        return ""
    return text


def _agents_path(state_dir: Path) -> Path:
    return state_dir / "agents.json"


def _secret_path(state_dir: Path, email: str) -> Path:
    digest = hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()
    return state_dir / "agent-secrets" / digest


def default_agent() -> dict[str, Any]:
    return {
        "email": DEFAULT_AGENT_EMAIL,
        "kind": "system",
        "github_login": "",
        "github_permission": "",
        "browsers": {name: "missing" for name in BROWSERS},
        "updated_at": 0.0,
    }


def _normalize_agent(raw: Any) -> dict[str, Any]:
    agent = default_agent()
    if not isinstance(raw, dict):
        return agent
    email = str(raw.get("email") or "").strip().lower()
    if _email_ok(email):
        agent["email"] = email
    agent["github_login"] = _clean_login(str(raw.get("github_login") or ""))
    permission = str(raw.get("github_permission") or "").strip().lower()
    agent["github_permission"] = "granted" if permission == "granted" else ""
    browsers = raw.get("browsers") if isinstance(raw.get("browsers"), dict) else {}
    for name in BROWSERS:
        agent["browsers"][name] = "ready" if str(browsers.get(name) or "") == "ready" else "missing"
    try:
        agent["updated_at"] = float(raw.get("updated_at") or 0)
    except (TypeError, ValueError):
        agent["updated_at"] = 0.0
    return agent


def load_agent(state_dir: Path) -> dict[str, Any]:
    path = _agents_path(state_dir)
    if not path.is_file():
        return default_agent()
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return default_agent()
    row = raw.get("system_agent") if isinstance(raw, dict) else None
    return _normalize_agent(row)


def save_agent(state_dir: Path, agent: dict[str, Any]) -> dict[str, Any]:
    clean = _normalize_agent(agent)
    clean["updated_at"] = time.time()
    path = _agents_path(state_dir)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps({"system_agent": clean}, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    tmp.replace(path)
    os.chmod(path, 0o600)
    return clean


def password_is_set(state_dir: Path, email: str) -> bool:
    return _secret_path(state_dir, email).is_file()


def store_password(state_dir: Path, email: str, password: str) -> str:
    """Write the agent password. Return an error, or an empty string."""
    secret = password.strip()
    if not secret:
        return ""
    if len(secret) < 8:
        return "Use a password of at least 8 characters."
    path = _secret_path(state_dir, email)
    path.parent.mkdir(parents=True, exist_ok=True)
    flags = os.O_WRONLY | os.O_CREAT | os.O_TRUNC
    fd = os.open(path, flags, 0o600)
    try:
        os.write(fd, secret.encode("utf-8"))
    finally:
        os.close(fd)
    os.chmod(path, 0o600)
    return ""


def verify_github_login(login: str) -> tuple[str, str]:
    """Confirm a GitHub username. Return (canonical login, error)."""
    text = login.strip()
    if not _LOGIN_RE.fullmatch(text):
        return "", "Use a GitHub username: letters, numbers, and hyphens, up to 39 characters."
    req = urllib.request.Request(
        f"https://api.github.com/users/{urllib.parse.quote(text)}",
        headers={"User-Agent": "forge-lenses-gateway", "Accept": "application/vnd.github+json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return "", "GitHub has no profile with that username."
        return "", "GitHub did not confirm that profile. Try again."
    except (OSError, json.JSONDecodeError, ValueError):
        return "", "GitHub did not confirm that profile. Try again."
    if not isinstance(data, dict):
        return "", "GitHub did not confirm that profile. Try again."
    canonical = _clean_login(str(data.get("login") or text))
    if not canonical:
        return "", "GitHub did not confirm that profile. Try again."
    return canonical, ""


def page_document(title: str, body: str) -> bytes:
    doc = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{_esc(title)}</title>
<style>
body {{ font-family: Georgia, serif; background:#f4f1ea; color:#1c1915; margin:0; }}
main {{ max-width: 52rem; margin: 8vh auto; padding: 2rem; background:#fff; border:1px solid #ddd; }}
button, a.button {{ display:inline-block; margin-top:1rem; background:#1c1915; color:#fff; padding:.55rem 1rem; text-decoration:none; border:0; font:inherit; cursor:pointer; }}
label {{ display:block; margin:.45rem 0; }}
.note {{ background:#f4f1ea; padding:.6rem .8rem; }}
</style></head><body><main>
{body}
</main></body></html>"""
    return doc.encode("utf-8")


def fetch_public_events(login: str) -> tuple[list[Any], str]:
    if not login:
        return [], ""
    req = urllib.request.Request(
        f"https://api.github.com/users/{urllib.parse.quote(login)}/events/public",
        headers={"User-Agent": "forge-lenses-gateway", "Accept": "application/vnd.github+json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError:
        return [], "GitHub did not return public events for that username."
    except (OSError, json.JSONDecodeError, ValueError):
        return [], "GitHub events could not be loaded."
    if not isinstance(data, list):
        return [], "GitHub events could not be loaded."
    return data, ""


def change_rows(events: list[Any], email: str, login: str) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    email_l = email.strip().lower()
    login_l = login.strip().lower()
    for event in events:
        if not isinstance(event, dict):
            continue
        actor = str((event.get("actor") or {}).get("login") or "")
        payload = event.get("payload") if isinstance(event.get("payload"), dict) else {}
        when = str(event.get("created_at") or "")
        repo = str((event.get("repo") or {}).get("name") or "")
        kind = str(event.get("type") or "")
        if kind == "PushEvent":
            commits = payload.get("commits") if isinstance(payload.get("commits"), list) else []
            for commit in commits:
                if not isinstance(commit, dict):
                    continue
                author = commit.get("author") if isinstance(commit.get("author"), dict) else {}
                author_email = str(author.get("email") or "")
                if actor.lower() != login_l and author_email.lower() != email_l:
                    continue
                message = str(commit.get("message") or "").splitlines()[0][:200]
                rows.append({"when": when, "repo": repo, "summary": message or "Commit", "url": str(commit.get("url") or "")})
        elif actor.lower() == login_l and kind in ("PullRequestEvent", "CreateEvent"):
            action = str(payload.get("action") or kind)
            ref = str(payload.get("ref") or "")
            summary = f"{action} {ref}".strip()
            rows.append({"when": when, "repo": repo, "summary": summary, "url": ""})
        if len(rows) >= 30:
            break
    return rows


def _nav() -> str:
    return (
        '<p><a href="/wizards">All wizards</a> · <a href="/account">GitHub profile</a> · '
        '<a href="/setup">Connected apps</a> · <a href="/studio/">Open Lenses</a></p>'
    )


def _note(query: str, fallback: str = "") -> str:
    params = urllib.parse.parse_qs(query)
    text = (params.get("msg") or [""])[0] or fallback
    if (params.get("saved") or [""])[0] == "1" and not text:
        text = "Saved."
    if not text:
        return ""
    return f'<p class="note">{_esc(text)}</p>'


def _status_label(value: str, ready: str, missing: str) -> str:
    return ready if value == "ready" or value == "granted" or value else missing


def render_index(actor_email: str, actor_github: str, agent: dict[str, Any], password_set: bool) -> str:
    github = "Connected" if actor_github else "Not connected"
    browsers = agent["browsers"]
    browser_bits = ", ".join(
        f"{_BROWSER_LABELS[name]} {'ready' if browsers[name] == 'ready' else 'not ready'}" for name in BROWSERS
    )
    permission = "granted" if agent.get("github_permission") == "granted" else "not granted"
    secret = "password stored" if password_set else "password not stored"
    return f"""
<h1>Setup wizards</h1>
<p>Signed in as <strong>{_esc(actor_email)}</strong>. These steps connect the workspace GitHub profile, prepare Open WebUI in Chrome and Edge, and register the system agent.</p>
<ol>
<li><a href="/wizards/github">Connect GitHub</a> — { _esc(github) }{f" ({_esc(actor_github)})" if actor_github else ""}</li>
<li><a href="/wizards/openwebui">Open WebUI in Chrome and Edge</a> — {_esc(browser_bits)}</li>
<li><a href="/wizards/agent">System agent</a> — {_esc(agent["email"])}, {secret}, GitHub permission {permission}</li>
<li><a href="/wizards/code">Code workspace</a> — clone and manage <code>~/Code</code> in your tenant container</li>
</ol>
{_nav()}
"""


def render_github(actor_email: str, actor_github: str, query: str) -> str:
    if actor_github:
        href = f"https://github.com/{urllib.parse.quote(actor_github)}"
        current = f'<p>Current profile: <a href="{_esc(href)}">{_esc(href)}</a></p>'
    else:
        current = "<p>No GitHub profile is attached to this workspace yet.</p>"
    return f"""
<h1>Connect GitHub</h1>
<p>Signed in as <strong>{_esc(actor_email)}</strong>. Lenses checks the username against GitHub before saving it.</p>
{_note(query)}
{current}
<form method="post" action="/account">
<p><label>GitHub username <input name="github_login" value="{_esc(actor_github)}" autocomplete="off" spellcheck="false" placeholder="octocat"></label>
<button type="submit">Check and save</button></p>
</form>
<p>After GitHub is connected, use <a href="/wizards/code">Code workspace</a> to pick repositories from a list—no URLs to type.</p>
<p>The system agent has its own GitHub username on the <a href="/wizards/agent">agent wizard</a>.</p>
{_nav()}
"""


def render_openwebui(agent: dict[str, Any], query: str) -> str:
    boxes = []
    for name in BROWSERS:
        checked = " checked" if agent["browsers"][name] == "ready" else ""
        boxes.append(
            f'<label><input type="checkbox" name="{name}" value="ready"{checked}> {_BROWSER_LABELS[name]} signed in</label>'
        )
    return f"""
<h1>Open WebUI in Chrome and Edge</h1>
<p>Open <a href="{OPENWEBUI_ORIGIN}">{OPENWEBUI_ORIGIN}</a> in Chrome and again in Edge. Sign each browser in as <strong>{_esc(agent["email"])}</strong>. Mark a browser ready after that sign-in works.</p>
<p>Lenses does not copy a laptop browser profile and does not start Open WebUI on this computer.</p>
{_note(query)}
<form method="post" action="/wizards/openwebui">
<p>{" ".join(boxes)}</p>
<p><button type="submit">Save browser setup</button></p>
</form>
{_nav()}
"""


def render_agent(agent: dict[str, Any], password_set: bool, query: str) -> str:
    secret = "A password is stored for this agent." if password_set else "No password is stored yet."
    permission = "GitHub permission is granted for this username." if agent.get("github_permission") == "granted" else "GitHub permission is not granted yet."
    login = agent.get("github_login") or ""
    grant = ""
    if login:
        grant = """
<form method="post" action="/wizards/agent/grant">
<p><button type="submit">Grant GitHub permission</button></p>
</form>
<p><a href="/wizards/agent/changes">See changes by this agent</a></p>
"""
    return f"""
<h1>System agent</h1>
<p>The agent account is separate from the person signed in to Lenses. The password is written only to the gateway state directory and is not shown again.</p>
{_note(query)}
<p>{secret} {permission}</p>
<form method="post" action="/wizards/agent">
<p><label>Agent email <input type="email" name="email" value="{_esc(agent["email"])}" required></label></p>
<p><label>GitHub username <input name="github_login" value="{_esc(login)}" autocomplete="off" spellcheck="false" placeholder="octocat"></label></p>
<p><label>Password <input type="password" name="password" autocomplete="new-password"></label></p>
<p><button type="submit">Save agent account</button></p>
</form>
<p>Leave the password empty to keep the one already stored. Grant runs only after GitHub confirms the username. The password is not sent to GitHub.</p>
{grant}
{_nav()}
"""


def render_changes(agent: dict[str, Any], events: list[Any], error: str) -> str:
    login = str(agent.get("github_login") or "")
    email = str(agent.get("email") or "")
    if not login:
        body = "<p>Save a GitHub username for the agent before listing changes.</p>"
    else:
        rows = change_rows(events, email, login)
        if error:
            listing = f'<p class="note">{_esc(error)}</p>'
        elif not rows:
            listing = "<p>No public GitHub changes for this agent yet.</p>"
        else:
            items = []
            for row in rows:
                link = f' <a href="{_esc(row["url"])}">commit</a>' if row["url"] else ""
                items.append(
                    f"<li>{_esc(row['when'])} {_esc(row['repo'])} — {_esc(row['summary'])}{link}</li>"
                )
            listing = "<ul>" + "".join(items) + "</ul>"
        body = f"<p>Public GitHub events for <strong>{_esc(login)}</strong> and commits that name <strong>{_esc(email)}</strong>.</p>{listing}"
    return f"""
<h1>Changes by the system agent</h1>
{body}
{_nav()}
"""


def _redirect(path: str, app_origin: str, message: str = "") -> WizardResult:
    query = "?saved=1" if not message else "?msg=" + urllib.parse.quote(message)
    return WizardResult(status=302, location=f"{app_origin}{path}{query}")


def dispatch(
    *,
    method: str,
    path: str,
    query: str,
    actor_email: str,
    actor_github: str,
    is_admin: bool,
    fields: dict[str, str],
    state_dir: Path,
    app_origin: str,
    verify_login: VerifyLogin,
    fetch_events: FetchEvents,
    exec_git=None,
    exec_git_with_token=None,
) -> WizardResult:
    if not is_admin:
        return WizardResult(
            status=403,
            title="Admins only",
            body="<h1>Admins only</h1><p>Setup wizards are limited to admin accounts.</p>",
        )
    route = path.rstrip("/") or "/"
    if exec_git is not None and (route == "/wizards/code" or route.startswith("/wizards/code/")):
        import code_workspace as cw

        hit = cw.dispatch_code(
            method=method,
            path=path,
            query=query,
            fields=fields,
            state_dir=state_dir,
            app_origin=app_origin,
            actor_email=actor_email,
            actor_github=actor_github,
            exec_git=exec_git,
            exec_git_with_token=exec_git_with_token or exec_git,
        )
        if hit is not None:
            return WizardResult(
                status=hit.status,
                title=hit.title,
                body=hit.body,
                location=hit.location,
            )
    agent = load_agent(state_dir)
    if method == "POST" and route == "/wizards/openwebui":
        agent["browsers"] = {name: "ready" if fields.get(name) == "ready" else "missing" for name in BROWSERS}
        save_agent(state_dir, agent)
        return _redirect("/wizards/openwebui", app_origin)
    if method == "POST" and route == "/wizards/agent":
        email = str(fields.get("email") or "").strip().lower()
        if not _email_ok(email):
            return _redirect("/wizards/agent", app_origin, "Enter a valid agent email.")
        login = _clean_login(str(fields.get("github_login") or ""))
        if str(fields.get("github_login") or "").strip() and not login:
            return _redirect("/wizards/agent", app_origin, "Use a GitHub username: letters, numbers, and hyphens.")
        previous = str(agent["email"])
        previous_login = str(agent.get("github_login") or "")
        if previous != email and password_is_set(state_dir, previous) and not str(fields.get("password") or "").strip():
            return _redirect("/wizards/agent", app_origin, "Enter the password again when the agent email changes.")
        err = store_password(state_dir, email, str(fields.get("password") or ""))
        if err:
            return _redirect("/wizards/agent", app_origin, err)
        if previous != email:
            old = _secret_path(state_dir, previous)
            if old.is_file():
                old.unlink()
        agent["email"] = email
        agent["github_login"] = login
        if login != previous_login:
            agent["github_permission"] = ""
        save_agent(state_dir, agent)
        return _redirect("/wizards/agent", app_origin)
    if method == "POST" and route == "/wizards/agent/grant":
        login = str(agent.get("github_login") or "")
        if not login:
            return _redirect("/wizards/agent", app_origin, "Save the agent GitHub username before granting permission.")
        canonical, err = verify_login(login)
        if err or not canonical:
            return _redirect("/wizards/agent", app_origin, err or "GitHub did not confirm that username.")
        agent["github_login"] = canonical
        agent["github_permission"] = "granted"
        save_agent(state_dir, agent)
        return _redirect("/wizards/agent", app_origin)
    if route in ("/wizards", "/wizard"):
        return WizardResult(body=render_index(actor_email, actor_github, agent, password_is_set(state_dir, agent["email"])))
    if route == "/wizards/github":
        return WizardResult(title="Connect GitHub", body=render_github(actor_email, actor_github, query))
    if route == "/wizards/openwebui":
        return WizardResult(title="Open WebUI browsers", body=render_openwebui(agent, query))
    if route == "/wizards/agent":
        return WizardResult(
            title="System agent",
            body=render_agent(agent, password_is_set(state_dir, agent["email"]), query),
        )
    if route == "/wizards/agent/changes":
        events, error = fetch_events(str(agent.get("github_login") or ""))
        return WizardResult(title="Agent changes", body=render_changes(agent, events, error))
    return WizardResult(status=404, title="Not found", body="<h1>Not found</h1><p>That wizard does not exist.</p>")
