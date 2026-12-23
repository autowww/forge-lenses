#!/usr/bin/env python3
"""Public Lenses gateway: Google sign-in, then one container per account.

Sign-in starts on the auth host (default https://login.forgedc.net). The
session cookies are set only on the app host (default https://lenses.forgedc.net).

Only Google accounts listed as active tenants may enter. Unknown accounts are
recorded as pending and cannot sign in until an admin approves them at /admin.
A signed-in account sets its GitHub profile at /account. The gateway confirms
the username with GitHub, then stores it as that workspace's github_login.

Each account gets its own Docker container and workspace volume. Containers
publish on 127.0.0.1 only, drop all capabilities, and sit on a private network
so they cannot reach each other.
"""

from __future__ import annotations

import hashlib
import html
import json
import os
import re
import secrets
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

_GW_DIR = Path(__file__).resolve().parent
import sys

if str(_GW_DIR) not in sys.path:
    sys.path.insert(0, str(_GW_DIR))

import gateway_external_auth as gext  # noqa: E402
import breakdown_board as bb  # noqa: E402
import code_workspace as cw  # noqa: E402
import gateway_tenant_profiles as gtp  # noqa: E402
import operator_wizards as wiz  # noqa: E402
import tenant_profiles as tp  # noqa: E402
from lenses.auth_oidc import (
    exchange_code_for_tokens,
    fetch_discovery,
    load_oidc_config,
    pop_verifier_for_state,
    resolve_oidc_profile,
    start_authorize_url,
)

APP_ORIGIN = os.environ.get("LENSES_APP_ORIGIN", "https://lenses.forgedc.net").rstrip("/")
AUTH_ORIGIN = os.environ.get("LENSES_AUTH_ORIGIN", "https://login.forgedc.net").rstrip("/")
REDIRECT_URI = os.environ.get(
    "LENSES_OIDC_REDIRECT_URI",
    "https://login.forgedc.net/stickerboard/api/auth/oidc/callback",
)
LISTEN_HOST = os.environ.get("LENSES_GATEWAY_HOST", "127.0.0.1")
LISTEN_PORT = int(os.environ.get("LENSES_GATEWAY_PORT", "8090"))
STATE_DIR = Path(os.environ.get("LENSES_GATEWAY_STATE", Path.home() / ".local/share/forge-lenses-gateway"))
IMAGE = os.environ.get("LENSES_USER_IMAGE", "forge-lenses-user:local")
AGENT_IMAGE = os.environ.get("FORGE_SDLC_AGENT_IMAGE", "forge-sdlc-agent:local")
AGENT_IDLE_SEC = int(os.environ.get("FORGE_SDLC_AGENT_IDLE_SEC", "1800"))
MAX_AGENTS = int(os.environ.get("FORGE_SDLC_AGENT_MAX_RUNNING", "4"))
IDLE_SEC = int(os.environ.get("LENSES_USER_IDLE_SEC", "1800"))
MAX_RUNNING = int(os.environ.get("LENSES_USER_MAX_RUNNING", "8"))
COOKIE = "lenses_user"
INNER_COOKIE = "lenses_session"
INNER_TTL = 8 * 60 * 60
SESSION_TTL = 12 * 60 * 60
_GITHUB_LOGIN_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
_DEFAULT_ADMIN_EMAILS = ("info@autowww.org", "leonid.zvyagintsev@gmail.com")
PROFILE_API_SECRET = os.environ.get("LENSES_GATEWAY_PROFILE_SECRET", "").strip()
_SETUP_SIGNIN: dict[str, str] = {}

_lock = threading.Lock()
_tenants_lock = threading.Lock()
_sessions: dict[str, dict[str, Any]] = {}
_tickets: dict[str, tuple[float, str, str]] = {}
_users: dict[str, dict[str, Any]] = {}
_agents: dict[str, dict[str, Any]] = {}


def _load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        chunk = line.strip()
        if not chunk or chunk.startswith("#") or "=" not in chunk:
            continue
        key, _, val = chunk.partition("=")
        key = key.strip()
        if key and key not in os.environ:
            os.environ[key] = val.strip().strip('"').strip("'")


def _admin_seeds() -> list[str]:
    raw = os.environ.get("LENSES_GATEWAY_ADMINS", "")
    if raw.strip():
        return [part.strip().lower() for part in raw.split(",") if "@" in part]
    return list(_DEFAULT_ADMIN_EMAILS)


def _user_key(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:16]


def _email_ok(email: str) -> bool:
    text = email.strip().lower()
    return "@" in text and " " not in text and "/" not in text and len(text) <= 200


def _clean_github_login(login: str) -> str:
    text = login.strip()
    if not _GITHUB_LOGIN_RE.fullmatch(text):
        return ""
    return text


def lookup_github_profile(login: str) -> tuple[str, str]:
    """Confirm the username is a GitHub profile. Return (canonical login, error)."""
    text = login.strip()
    if not _GITHUB_LOGIN_RE.fullmatch(text):
        return "", "Use a GitHub username: letters, numbers, and hyphens, up to 39 characters."
    req = urllib.request.Request(
        f"https://api.github.com/users/{urllib.parse.quote(text)}",
        headers={
            "User-Agent": "forge-lenses-gateway",
            "Accept": "application/vnd.github+json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return "", "GitHub has no profile with that username."
        return "", "GitHub did not confirm that profile. Try again."
    except (urllib.error.URLError, json.JSONDecodeError, OSError, TimeoutError):
        return "", "Could not reach GitHub to confirm that profile."
    if not isinstance(data, dict):
        return "", "GitHub did not confirm that profile."
    canonical = str(data.get("login") or "").strip()
    if not canonical or canonical.lower() != text.lower():
        return "", "GitHub has no profile with that username."
    return canonical, ""


def set_github_login(email: str, login: str) -> tuple[str, str]:
    """Store a confirmed GitHub login on the tenant. Empty login clears it."""
    canonical = ""
    if login.strip():
        canonical, err = lookup_github_profile(login)
        if err:
            return "", err
    key = email.strip().lower()
    with _tenants_lock:
        data = _read_tenants()
        found = None
        for row in data["tenants"]:
            if row["email"] == key:
                found = row
                break
        if found is None:
            return "", "This account is not a tenant."
        found["github_login"] = canonical
        found["updated_at"] = time.time()
        _write_tenants(data)
    return canonical, ""


def _email_verified(tokens: dict[str, Any]) -> bool:
    raw = tokens.get("id_token")
    if not isinstance(raw, str) or raw.count(".") < 2:
        return False
    payload = raw.split(".")[1]
    pad = "=" * (-len(payload) % 4)
    try:
        data = json.loads(__import__("base64").urlsafe_b64decode(payload + pad))
    except (json.JSONDecodeError, ValueError):
        return False
    return bool(isinstance(data, dict) and data.get("email_verified") is True)


def _cookie_sid(header: str | None) -> str:
    if not header:
        return ""
    for part in header.split(";"):
        name, _, val = part.strip().partition("=")
        if name == COOKIE:
            return urllib.parse.unquote(val)
    return ""


def _session_email(handler: BaseHTTPRequestHandler) -> str:
    sid = _cookie_sid(handler.headers.get("Cookie"))
    if not sid:
        return ""
    with _lock:
        row = _sessions.get(sid)
        if not row:
            return ""
        if float(row.get("exp") or 0) < time.time():
            _sessions.pop(sid, None)
            return ""
        return str(row.get("email") or "")


def _tenants_path() -> Path:
    return STATE_DIR / "tenants.json"


def _blank_tenant(email: str, *, role: str, status: str, display_name: str = "") -> dict[str, Any]:
    now = time.time()
    return {
        "email": email,
        "role": role,
        "status": status,
        "display_name": display_name[:120],
        "github_login": "",
        "profiles": tp.default_profiles(),
        "seen_at": now,
        "updated_at": now,
    }


def _normalize_tenant(row: dict[str, Any]) -> dict[str, Any] | None:
    email = str(row.get("email") or "").strip().lower()
    if not _email_ok(email):
        return None
    role = str(row.get("role") or "member").strip().lower()
    status = str(row.get("status") or "pending").strip().lower()
    if role not in ("admin", "member"):
        role = "member"
    if status not in ("active", "pending", "disabled"):
        status = "pending"
    return {
        "email": email,
        "role": role,
        "status": status,
        "display_name": str(row.get("display_name") or "")[:120],
        "github_login": _clean_github_login(str(row.get("github_login") or "")),
        "profiles": tp.normalize_profiles(row.get("profiles")),
        "seen_at": float(row.get("seen_at") or 0),
        "updated_at": float(row.get("updated_at") or 0),
    }


def _read_tenants() -> dict[str, Any]:
    path = _tenants_path()
    if not path.is_file():
        return {"tenants": []}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"tenants": []}
    rows: list[dict[str, Any]] = []
    if isinstance(raw, dict) and isinstance(raw.get("tenants"), list):
        for item in raw["tenants"]:
            if isinstance(item, dict):
                norm = _normalize_tenant(item)
                if norm:
                    rows.append(norm)
    return {"tenants": rows}


def _write_tenants(data: dict[str, Any]) -> None:
    path = _tenants_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    tmp.replace(path)
    os.chmod(path, 0o600)


def seed_admins() -> None:
    with _tenants_lock:
        data = _read_tenants()
        known = {str(row["email"]) for row in data["tenants"]}
        changed = False
        for email in _admin_seeds():
            if email not in known:
                data["tenants"].append(_blank_tenant(email, role="admin", status="active"))
                changed = True
        if changed or not _tenants_path().is_file():
            data["tenants"].sort(key=lambda row: str(row["email"]))
            _write_tenants(data)


def tenant_record(email: str) -> dict[str, Any] | None:
    key = email.strip().lower()
    with _tenants_lock:
        for row in _read_tenants()["tenants"]:
            if row["email"] == key:
                return dict(row)
    return None


def save_tenant_profiles(email: str, profiles: dict[str, dict[str, str]]) -> None:
    key = email.strip().lower()
    with _tenants_lock:
        data = _read_tenants()
        for row in data["tenants"]:
            if row["email"] == key:
                row["profiles"] = tp.normalize_profiles(profiles)
                row["updated_at"] = time.time()
                _write_tenants(data)
                return


def _user_row(email: str) -> dict[str, Any] | None:
    key = _user_key(email)
    with _lock:
        row = _users.get(key)
        return dict(row) if row else None


def sidecar_port_for(email: str) -> int | None:
    key = _user_key(email)
    with _lock:
        row = _agents.get(key)
    if not row:
        return None
    sp = row.get("sidecar_port")
    return int(sp) if sp else None


def cdp_port_for(email: str) -> int | None:
    key = _user_key(email)
    with _lock:
        row = _agents.get(key)
    if not row:
        return None
    cp = row.get("cdp_port")
    return int(cp) if cp else None


def _agent_name(key: str) -> str:
    return f"sdlc-agent-{key}"


def _agent_network(key: str) -> str:
    return f"sdlc-agent-net-{key}"


def tenant_can_sign_in(email: str) -> bool:
    row = tenant_record(email)
    return bool(row and row.get("status") == "active")


def tenant_is_admin(email: str) -> bool:
    row = tenant_record(email)
    return bool(row and row.get("role") == "admin" and row.get("status") == "active")


def note_google_account(email: str, display_name: str) -> dict[str, Any]:
    key = email.strip().lower()
    with _tenants_lock:
        data = _read_tenants()
        found: dict[str, Any] | None = None
        for row in data["tenants"]:
            if row["email"] == key:
                found = row
                break
        now = time.time()
        if found is None:
            found = _blank_tenant(key, role="member", status="pending", display_name=display_name)
            data["tenants"].append(found)
        else:
            found["seen_at"] = now
            if display_name.strip():
                found["display_name"] = display_name.strip()[:120]
        data["tenants"].sort(key=lambda row: str(row["email"]))
        _write_tenants(data)
        return dict(found)


def save_tenant(email: str, role: str, status: str, actor: str) -> str:
    key = email.strip().lower()
    if not _email_ok(key):
        return "Enter a full email address."
    if role not in ("admin", "member") or status not in ("active", "pending", "disabled"):
        return "Choose a role and a status."
    with _tenants_lock:
        data = _read_tenants()
        admins = [
            row
            for row in data["tenants"]
            if row["role"] == "admin" and row["status"] == "active" and row["email"] != key
        ]
        if role != "admin" or status != "active":
            if not admins and any(row["email"] == key and row["role"] == "admin" for row in data["tenants"]):
                return "Keep at least one active admin."
            if not admins and key == actor.strip().lower() and role == "admin" and status != "active":
                return "Keep at least one active admin."
        now = time.time()
        found = None
        for row in data["tenants"]:
            if row["email"] == key:
                found = row
                break
        if found is None:
            found = _blank_tenant(key, role=role, status=status)
            data["tenants"].append(found)
        found["role"] = role
        found["status"] = status
        found["updated_at"] = now
        active_admins = [
            row for row in data["tenants"] if row["role"] == "admin" and row["status"] == "active"
        ]
        if not active_admins:
            return "Keep at least one active admin."
        data["tenants"].sort(key=lambda row: str(row["email"]))
        _write_tenants(data)
    return ""


def _write_github_registry(workspace: Path, github_login: str) -> None:
    path = workspace / "lenses-workspace-registry.json"
    data: dict[str, Any] = {}
    if path.is_file():
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raw = {}
        if isinstance(raw, dict):
            data = raw
    if github_login:
        data["github_login"] = github_login
        repo = workspace / ".lenses-repo" / github_login
        repo.mkdir(parents=True, exist_ok=True)
        keep = repo / ".gitkeep"
        if not keep.exists():
            keep.write_text("", encoding="utf-8")
    else:
        data.pop("github_login", None)
    path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def prepare_workspace(email: str, session_id: str, display_name: str, github_login: str = "") -> None:
    """Write the inner Lenses user record and session before the container starts."""
    workspace = STATE_DIR / "workspaces" / _user_key(email)
    local = workspace / ".lenses-local"
    local.mkdir(parents=True, exist_ok=True)
    login = github_login or email
    admins = [email] if not github_login or github_login == email else [email, github_login]
    policy = {
        "version": 1,
        "bootstrap_completed": True,
        "policy_enabled": True,
        "super_admins": admins,
        "projects": {},
    }
    (local / "lenses-access.json").write_text(
        json.dumps(policy, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    sessions = {
        session_id: {
            "login": login,
            "at": time.time(),
            "auth_provider": "oidc",
            "email": email,
            "display_name": (display_name or login)[:120],
        }
    }
    (local / "lenses-sessions.json").write_text(
        json.dumps(sessions, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    _write_github_registry(workspace, github_login)


def _docker(args: list[str], timeout: int = 60) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["docker", *args],
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )


def _container_name(key: str) -> str:
    return f"lenses-u-{key}"


def _network_name(key: str) -> str:
    return f"lenses-net-{key}"


def _parse_host_port(text: str) -> int | None:
    for line in text.splitlines():
        chunk = line.strip()
        if "->" in chunk:
            chunk = chunk.split("->", 1)[1].strip()
        if chunk.startswith("127.0.0.1:") and chunk.rsplit(":", 1)[-1].isdigit():
            return int(chunk.rsplit(":", 1)[-1])
    return None


def _stop_lru_locked() -> None:
    running = [row for row in _users.values() if row.get("running")]
    if len(running) < MAX_RUNNING:
        return
    victim = min(running, key=lambda row: float(row.get("last") or 0))
    key = str(victim["key"])
    _docker(["stop", "-t", "5", _container_name(key)], timeout=30)
    victim["running"] = False


def ensure_container(email: str, *, refresh: bool = False) -> tuple[int | None, str, bool]:
    key = _user_key(email)
    name = _container_name(key)
    net = _network_name(key)
    vol = STATE_DIR / "workspaces" / key
    vol.mkdir(parents=True, exist_ok=True)
    with _lock:
        _stop_lru_locked()
    inspect = _docker(["inspect", "-f", "{{.State.Running}}", name], timeout=20)
    running = inspect.returncode == 0 and inspect.stdout.strip() == "true"
    fresh = False
    if inspect.returncode != 0:
        net_ls = _docker(["network", "inspect", net], timeout=20)
        if net_ls.returncode != 0:
            made = _docker(["network", "create", "--driver", "bridge", net], timeout=30)
            if made.returncode != 0:
                return None, made.stderr.strip() or "network_create_failed", False
        started = _docker(
            [
                "run",
                "-d",
                "--name",
                name,
                "--network",
                net,
                "--read-only",
                "--tmpfs",
                "/tmp:rw,nosuid,nodev,size=64m",
                "--cap-drop",
                "ALL",
                "--security-opt",
                "no-new-privileges:true",
                "--pids-limit",
                "256",
                "--memory",
                "768m",
                "--cpus",
                "1",
                "-p",
                "127.0.0.1::8080",
                "-v",
                f"{vol}:/workspace",
                "-e",
                "LENSES_WORKSPACE_ROOT=/workspace",
                "-e",
                "LENSES_ALLOW_ACTIONS=1",
                "-e",
                "HOME=/workspace",
                "-e",
                "PYTHONDONTWRITEBYTECODE=1",
                IMAGE,
            ],
            timeout=60,
        )
        if started.returncode != 0:
            return None, started.stderr.strip() or "container_start_failed", False
        fresh = True
    elif refresh or not running:
        again = _docker(["restart" if running else "start", name], timeout=40)
        if again.returncode != 0:
            return None, again.stderr.strip() or "container_restart_failed", False
        fresh = True
    mapped = _docker(["port", name, "8080"], timeout=20)
    port = _parse_host_port(mapped.stdout)
    if port is None:
        return None, "port_map_missing", False
    with _lock:
        _users[key] = {"key": key, "email": email, "port": port, "last": time.time(), "running": True}
    return port, "", fresh


def ensure_agent_container(email: str, *, refresh: bool = False) -> tuple[int | None, str, bool]:
    """Isolated Forge SDLC agent browser. Not the Lenses studio container."""
    key = _user_key(email)
    name = _agent_name(key)
    net = _agent_network(key)
    vol = STATE_DIR / "agent-workspaces" / key
    vol.mkdir(parents=True, exist_ok=True)
    with _lock:
        running_agents = [row for row in _agents.values() if row.get("running")]
        if len(running_agents) >= MAX_AGENTS:
            victim = min(running_agents, key=lambda row: float(row.get("last") or 0))
            _docker(["stop", "-t", "5", _agent_name(str(victim["key"]))], timeout=30)
            victim["running"] = False
    inspect = _docker(["inspect", "-f", "{{.State.Running}}", name], timeout=20)
    running = inspect.returncode == 0 and inspect.stdout.strip() == "true"
    fresh = False
    if inspect.returncode != 0:
        net_ls = _docker(["network", "inspect", net], timeout=20)
        if net_ls.returncode != 0:
            made = _docker(
                ["network", "create", "--driver", "bridge", net],
                timeout=30,
            )
            if made.returncode != 0:
                return None, made.stderr.strip() or "agent_network_create_failed", False
        started = _docker(
            [
                "run",
                "-d",
                "--name",
                name,
                "--network",
                net,
                "--read-only",
                "--tmpfs",
                "/tmp:rw,nosuid,nodev,size=256m",
                "--shm-size",
                "256m",
                "--cap-drop",
                "ALL",
                "--security-opt",
                "no-new-privileges:true",
                "--pids-limit",
                "512",
                "--memory",
                "1536m",
                "--cpus",
                "1",
                "--label",
                "org.forgesdlc.container_class=forge_sdlc_agent",
                "-p",
                "127.0.0.1::8081",
                "-p",
                "127.0.0.1::9222",
                "-v",
                f"{vol}:/workspace",
                "-e",
                "LENSES_WORKSPACE_ROOT=/workspace",
                "-e",
                "HOME=/workspace",
                "-e",
                "PYTHONDONTWRITEBYTECODE=1",
                AGENT_IMAGE,
            ],
            timeout=60,
        )
        if started.returncode != 0:
            return None, started.stderr.strip() or "agent_container_start_failed", False
        fresh = True
    elif refresh or not running:
        again = _docker(["restart" if running else "start", name], timeout=40)
        if again.returncode != 0:
            return None, again.stderr.strip() or "agent_container_restart_failed", False
        fresh = True
    sidecar_port = _parse_host_port(_docker(["port", name, "8081"], timeout=20).stdout)
    cdp_port = _parse_host_port(_docker(["port", name, "9222"], timeout=20).stdout)
    if sidecar_port is None:
        return None, "agent_port_map_missing", False
    with _lock:
        _agents[key] = {
            "key": key,
            "email": email,
            "sidecar_port": sidecar_port,
            "cdp_port": cdp_port,
            "last": time.time(),
            "running": True,
        }
    return sidecar_port, "", fresh


def _wait_ready(port: int) -> bool:
    for _ in range(40):
        try:
            conn = HTTPConnection("127.0.0.1", port, timeout=2)
            conn.request("GET", "/studio/")
            resp = conn.getresponse()
            resp.read(64)
            conn.close()
            if resp.status < 500:
                return True
        except OSError:
            time.sleep(0.25)
    return False


def _idle_reaper() -> None:
    while True:
        time.sleep(60)
        now = time.time()
        with _lock:
            stale = [
                row
                for row in _users.values()
                if row.get("running") and now - float(row.get("last") or 0) > IDLE_SEC
            ]
        for row in stale:
            _docker(["stop", "-t", "5", _container_name(str(row["key"]))], timeout=30)
            with _lock:
                row["running"] = False
        with _lock:
            stale_agents = [
                row
                for row in _agents.values()
                if row.get("running") and now - float(row.get("last") or 0) > AGENT_IDLE_SEC
            ]
        for row in stale_agents:
            _docker(["stop", "-t", "5", _agent_name(str(row["key"]))], timeout=30)
            with _lock:
                row["running"] = False


def _clear_cookies() -> list[tuple[str, str]]:
    gone = "HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"
    return [
        ("Set-Cookie", f"{COOKIE}=; {gone}"),
        ("Set-Cookie", f"{INNER_COOKIE}=; {gone}"),
    ]


def _page(title: str, body: str) -> bytes:
    doc = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{html.escape(title)}</title>
<style>
body {{ font-family: Georgia, serif; background:#f4f1ea; color:#1c1915; margin:0; }}
main {{ max-width: 52rem; margin: 8vh auto; padding: 2rem; background:#fff; border:1px solid #ddd; }}
a.button, button {{ display:inline-block; margin-top:1rem; background:#1c1915; color:#fff; padding:.55rem 1rem; text-decoration:none; border:0; font:inherit; cursor:pointer; }}
table {{ width:100%; border-collapse:collapse; margin-top:1rem; }}
th, td {{ text-align:left; padding:.45rem .3rem; border-bottom:1px solid #e6e1d6; vertical-align:middle; }}
select, input[type=email] {{ font:inherit; padding:.35rem; }}
.note {{ background:#f4f1ea; padding:.6rem .8rem; }}
.error {{ color:#8a2a1a; }}
</style></head><body><main>
{body}
</main></body></html>
"""
    return doc.encode("utf-8")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[lenses-gateway] {self.address_string()} {fmt % args}")

    def _send(self, status: int, body: bytes, content_type: str, extra: list[tuple[str, str]] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for key, val in extra or []:
            self.send_header(key, val)
        self.end_headers()
        self.wfile.write(body)

    def _redirect(self, location: str, extra: list[tuple[str, str]] | None = None) -> None:
        self._send(302, b"", "text/plain", [("Location", location), *(extra or [])])

    def _login_page(self, message: str = "") -> None:
        note = f"<p class=\"note\">{html.escape(message)}</p>" if message else ""
        body = f"""
<h1>Forge Lenses</h1>
<p>Sign in with Google. Your workspace and scripts run in a container that other accounts cannot see.</p>
{note}
<p><a class="button" href="{html.escape(AUTH_ORIGIN)}/api/auth/oidc/start">Log in with Google</a></p>
"""
        self._send(200, _page("Forge Lenses", body), "text/html; charset=utf-8")

    def _blocked(self, email: str, status: str) -> None:
        if status == "disabled":
            detail = "This Google account is disabled. An administrator can turn it back on."
        else:
            detail = "This Google account is not an active tenant yet. An administrator can approve it from the tenant list."
        body = f"""
<h1>Cannot sign in</h1>
<p>{html.escape(detail)}</p>
<p>Account: <strong>{html.escape(email)}</strong></p>
<p><a class="button" href="{html.escape(AUTH_ORIGIN)}/api/auth/oidc/start">Try a different Google account</a></p>
"""
        self._send(403, _page("Cannot sign in", body), "text/html; charset=utf-8", _clear_cookies())

    def _host(self) -> str:
        return (self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or "").split(",")[0].strip().lower()

    def do_GET(self) -> None:  # noqa: N802
        self._route()

    def do_POST(self) -> None:  # noqa: N802
        self._route()

    def do_PUT(self) -> None:  # noqa: N802
        self._route()

    def do_DELETE(self) -> None:  # noqa: N802
        self._route()

    def do_PATCH(self) -> None:  # noqa: N802
        self._route()

    def _route(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path or "/"
        if path == "/gateway/health":
            self._send(200, b'{"ok":true,"service":"lenses-user-gateway"}\n', "application/json")
            return
        if path == "/gateway/tenant-profile":
            self._gateway_tenant_profile(parsed.query)
            return
        if path == "/gateway/openwebui/models":
            self._gateway_openwebui_models(parsed.query)
            return
        if path == "/gateway/auth/redeem" and self.command == "POST":
            self._gateway_auth_redeem()
            return
        if path == "/api/auth/oidc/start":
            self._start()
            return
        if path in ("/api/auth/oidc/callback", "/stickerboard/api/auth/oidc/callback"):
            self._callback(parsed.query)
            return
        if path == "/api/auth/finish":
            self._finish(parsed.query)
            return
        if path == "/api/auth/logout":
            self._redirect(f"{APP_ORIGIN}/", _clear_cookies())
            return
        if path in ("/admin", "/admin/"):
            self._admin(parsed.query)
            return
        if path in ("/account", "/account/"):
            self._account(parsed.query)
            return
        wizard_path = path
        if path == "/studio/wizards" or path.startswith("/studio/wizards/"):
            wizard_path = path[len("/studio") :] or "/wizards"
        if wizard_path == "/wizards" or wizard_path.startswith("/wizards/"):
            self._wizards(wizard_path, parsed.query)
            return
        if path in ("/setup", "/setup/"):
            self._setup(parsed.query)
            return
        if path == "/setup/connect":
            self._setup_connect()
            return
        if path.startswith("/setup/signin/"):
            self._setup_signin(path, parsed.query)
            return
        if path in ("/login", "/"):
            email = _session_email(self)
            if not email:
                self._login_page()
                return
            row = tenant_record(email)
            if not row or row.get("status") != "active":
                self._blocked(email, str((row or {}).get("status") or "pending"))
                return
            if path == "/login":
                self._redirect(f"{APP_ORIGIN}/studio/")
                return
        email = _session_email(self)
        if not email:
            self._login_page()
            return
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._blocked(email, str((row or {}).get("status") or "pending"))
            return
        self._proxy(email)

    def _start(self) -> None:
        cfg = load_oidc_config()
        if cfg is None:
            self._send(503, b"Google sign-in is not configured\n", "text/plain")
            return
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        raw_rt = (qs.get("return_to") or [""])[0].strip()
        packed = gext.resolve_external_return_to(raw_rt) if raw_rt else None
        return_to = packed if packed else "/"
        try:
            url, _state, _verifier = start_authorize_url(
                issuer=cfg.issuer,
                client_id=cfg.client_id,
                redirect_uri=REDIRECT_URI,
                scopes=cfg.scopes,
                return_to=return_to,
            )
        except RuntimeError as exc:
            self._send(502, f"Google discovery failed: {exc}\n".encode(), "text/plain")
            return
        self._redirect(url)

    def _callback(self, query: str) -> None:
        params = urllib.parse.parse_qs(query)
        code = (params.get("code") or [""])[0]
        state = (params.get("state") or [""])[0]
        err = (params.get("error") or [""])[0]
        if err or not code or not state:
            self._login_page("Google did not complete sign-in. Try again.")
            return
        cfg = load_oidc_config()
        if cfg is None:
            self._send(503, b"Google sign-in is not configured\n", "text/plain")
            return
        verifier, return_to = pop_verifier_for_state(state)
        if not verifier:
            self._login_page("Sign-in expired. Start again.")
            return
        disc = fetch_discovery(cfg.issuer) or {}
        tokens = exchange_code_for_tokens(
            issuer=cfg.issuer,
            token_endpoint=str(disc.get("token_endpoint") or ""),
            client_id=cfg.client_id,
            client_secret=cfg.client_secret,
            redirect_uri=REDIRECT_URI,
            code=code,
            code_verifier=verifier,
        )
        if not tokens or not _email_verified(tokens):
            self._login_page("Google did not confirm this email. Use a verified Google account.")
            return
        profile = resolve_oidc_profile(tokens, str(disc.get("userinfo_endpoint") or "") or None)
        email = str((profile or {}).get("email") or "").strip().lower()
        display = str((profile or {}).get("display_name") or "").strip()
        if not email or "@" not in email:
            self._login_page("Google did not return an email address.")
            return
        row = note_google_account(email, display)
        if row.get("status") != "active":
            self._blocked(email, str(row.get("status") or "pending"))
            return
        ticket = secrets.token_urlsafe(32)
        with _lock:
            _tickets[ticket] = (time.time() + 90, email, display)
        ext_origin = gext.unpack_external_return(return_to)
        if ext_origin:
            self._redirect(gext.external_finish_url(ext_origin, ticket))
            return
        self._redirect(f"{APP_ORIGIN}/api/auth/finish?ticket={urllib.parse.quote(ticket)}")

    def _gateway_auth_redeem(self) -> None:
        length = int(self.headers.get("Content-Length") or "0")
        raw = self.rfile.read(length) if length else b""
        body: dict[str, str] = {}
        if raw.strip().startswith(b"{"):
            try:
                parsed = json.loads(raw.decode("utf-8"))
                if isinstance(parsed, dict):
                    body = {str(k): str(v) for k, v in parsed.items()}
            except json.JSONDecodeError:
                pass
        else:
            body = {
                key: (vals[0] if vals else "")
                for key, vals in urllib.parse.parse_qs(raw.decode("utf-8", errors="replace")).items()
            }
        ticket = (body.get("ticket") or "").strip()
        if not ticket:
            self._send(400, b'{"ok":false,"error":"missing_ticket"}\n', "application/json")
            return
        now = time.time()
        with _lock:
            hit = _tickets.pop(ticket, None)
            dead = [k for k, (exp, _, _) in _tickets.items() if exp < now]
            for key in dead:
                _tickets.pop(key, None)
        if not hit or hit[0] < now:
            self._send(401, b'{"ok":false,"error":"ticket_expired"}\n', "application/json")
            return
        email = hit[1]
        display = hit[2]
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._send(403, b'{"ok":false,"error":"tenant_not_active"}\n', "application/json")
            return
        payload = json.dumps(
            {"ok": True, "email": email, "display_name": display or str(row.get("display_name") or "")},
            separators=(",", ":"),
        ).encode("utf-8")
        self._send(200, payload + b"\n", "application/json")

    def _finish(self, query: str) -> None:
        ticket = (urllib.parse.parse_qs(query).get("ticket") or [""])[0]
        now = time.time()
        with _lock:
            hit = _tickets.pop(ticket, None)
            dead = [k for k, (exp, _, _) in _tickets.items() if exp < now]
            for key in dead:
                _tickets.pop(key, None)
        if not hit or hit[0] < now:
            self._login_page("Sign-in link expired. Start again.")
            return
        email = hit[1]
        display = hit[2]
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._blocked(email, str((row or {}).get("status") or "pending"))
            return
        sid = secrets.token_urlsafe(32)
        inner = self._open_workspace(
            email,
            display or str(row.get("display_name") or ""),
            str(row.get("github_login") or ""),
        )
        if not inner:
            return
        with _lock:
            _sessions[sid] = {"email": email, "exp": now + SESSION_TTL, "inner": inner}
        cookies = [
            ("Set-Cookie", f"{COOKIE}={sid}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age={SESSION_TTL}"),
            (
                "Set-Cookie",
                f"{INNER_COOKIE}={inner}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age={INNER_TTL}",
            ),
        ]
        self._redirect(f"{APP_ORIGIN}/studio/", cookies)

    def _open_workspace(self, email: str, display: str, github_login: str) -> str:
        inner = secrets.token_urlsafe(32)
        prepare_workspace(email, inner, display, github_login)
        port, err, _fresh = ensure_container(email, refresh=True)
        if port is None:
            self._send(503, f"Could not start your workspace container: {err}\n".encode(), "text/plain")
            return ""
        if not _wait_ready(port):
            self._send(503, b"Your workspace container is still starting. Reload in a few seconds.\n", "text/plain")
            return ""
        return inner

    def _docker_git(self, email: str, argv: list[str], workdir: str, *, push_token: str = "") -> tuple[int, str, str]:
        port, err, _fresh = ensure_container(email)
        if port is None:
            return 127, "", err or "container unavailable"
        name = _container_name(_user_key(email))
        if push_token and any(c in push_token for c in ('"', "\n", "\r")):
            return 127, "", "invalid token"
        user = ""
        vol = STATE_DIR / "workspaces" / _user_key(email)
        try:
            st = vol.stat()
        except OSError:
            st = None
        if st is not None:
            user = f"{st.st_uid}:{st.st_gid}"
        cmd = cw.docker_exec_git_cmd(name, argv, workdir, user=user, token=push_token)
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120, check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            return 127, "", str(exc)
        return proc.returncode, proc.stdout, proc.stderr

    def _wizards(self, path: str, query: str) -> None:
        email = self._require_active_tenant()
        if not email:
            return
        if path.rstrip("/") == "/wizards/breakdown":
            workspace = STATE_DIR / "workspaces" / _user_key(email)
            repo = (urllib.parse.parse_qs(query).get("repo") or [""])[0]
            self._send(200, bb.render_board(workspace, repo).encode("utf-8"), "text/html; charset=utf-8")
            return
        fields: dict[str, str] = {}
        if self.command == "POST":
            length = int(self.headers.get("Content-Length") or "0")
            raw = self.rfile.read(length) if length else b""
            parsed = urllib.parse.parse_qs(raw.decode("utf-8", errors="replace"))
            fields = {}
            for key, vals in parsed.items():
                if key == "pick":
                    fields[key] = "\n".join(v.strip() for v in vals if v.strip())
                else:
                    fields[key] = vals[0] if vals else ""
        row = tenant_record(email) or {}

        def _exec(argv: list[str], workdir: str) -> tuple[int, str, str]:
            return self._docker_git(email, argv, workdir)

        def _exec_push(argv: list[str], workdir: str) -> tuple[int, str, str]:
            token = cw.read_github_token(STATE_DIR, email)
            return self._docker_git(email, argv, workdir, push_token=token)

        result = wiz.dispatch(
            method=self.command,
            path=path,
            query=query,
            actor_email=email,
            actor_github=str(row.get("github_login") or ""),
            is_admin=tenant_is_admin(email),
            fields=fields,
            state_dir=STATE_DIR,
            app_origin=APP_ORIGIN,
            verify_login=lookup_github_profile,
            fetch_events=wiz.fetch_public_events,
            exec_git=_exec,
            exec_git_with_token=_exec_push,
        )
        if result.location:
            self._redirect(result.location)
            return
        self._send(result.status, _page(result.title, result.body), "text/html; charset=utf-8")

    def _account(self, query: str) -> None:
        email = _session_email(self)
        if not email:
            self._login_page("Sign in with Google, then set the GitHub profile for this workspace.")
            return
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._blocked(email, str((row or {}).get("status") or "pending"))
            return
        notice = ""
        saved_login = str(row.get("github_login") or "")
        if self.command == "POST":
            length = int(self.headers.get("Content-Length") or "0")
            raw = self.rfile.read(length) if length else b""
            fields = urllib.parse.parse_qs(raw.decode("utf-8", errors="replace"))
            wanted = (fields.get("github_login") or [""])[0]
            saved_login, notice = set_github_login(email, wanted)
            if not notice:
                inner = self._open_workspace(email, str(row.get("display_name") or ""), saved_login)
                if not inner:
                    return
                cookie = (
                    f"{INNER_COOKIE}={inner}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age={INNER_TTL}"
                )
                self._redirect(f"{APP_ORIGIN}/account?saved=1", [("Set-Cookie", cookie)])
                return
        params = urllib.parse.parse_qs(query)
        if (params.get("saved") or [""])[0] == "1" and not notice:
            notice = "Saved. Lenses is using this GitHub profile."
            saved_login = str((tenant_record(email) or {}).get("github_login") or saved_login)
        self._send(200 if not notice or notice.startswith("Saved") else 400, self._account_html(email, saved_login, notice), "text/html; charset=utf-8")

    def _account_html(self, email: str, github_login: str, notice: str) -> bytes:
        profile = ""
        if github_login:
            href = f"https://github.com/{urllib.parse.quote(github_login)}"
            profile = (
                f"<p>Current profile: <a href=\"{html.escape(href)}\">"
                f"{html.escape(href)}</a></p>"
            )
        else:
            profile = "<p>No GitHub profile is attached to this workspace yet.</p>"
        note = ""
        if notice:
            kind = "" if notice.startswith("Saved") else " error"
            note = f"<p class=\"note{kind}\">{html.escape(notice)}</p>"
        body = f"""
<h1>GitHub profile</h1>
<p>Signed in as <strong>{html.escape(email)}</strong>. Lenses uses the GitHub username for shared boards and the profile link. The username is checked against GitHub before it is saved.</p>
{profile}
{note}
<form method="post" action="/account">
<p>
<label>GitHub username <input name="github_login" value="{html.escape(github_login)}" autocomplete="off" spellcheck="false" placeholder="octocat"></label>
<button type="submit">Check and save</button>
</p>
</form>
<p>Leave the username empty and save to remove it.</p>
<p><a href="/wizards">Setup wizards</a> · <a href="/setup">Connected apps</a> · <a href="/studio/">Open Lenses</a>{' · <a href="/admin">Manage tenants</a>' if tenant_is_admin(email) else ''}</p>
"""
        return _page("GitHub profile", body)

    def _read_json_body(self, max_len: int = 64_000) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0 or length > max_len:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return {}
        return data if isinstance(data, dict) else {}

    def _require_active_tenant(self) -> str:
        email = _session_email(self)
        if not email:
            self._login_page("Sign in with Google first.")
            return ""
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._blocked(email, str((row or {}).get("status") or "pending"))
            return ""
        return email

    def _setup(self, query: str) -> None:
        email = self._require_active_tenant()
        if not email:
            return
        sp, err, _ = ensure_agent_container(email)
        if sp is None:
            self._send(503, f"Agent workspace unavailable: {err}\n".encode(), "text/plain")
            return
        profiles = tp.tenant_profiles_snapshot(tenant_record(email))
        profiles = gtp.sync_profiles_from_sidecar(sp, email, save_tenant_profiles)
        params = urllib.parse.parse_qs(query)
        active = str(_SETUP_SIGNIN.get(email) or (params.get("signin") or [""])[0])
        if active not in tp.PROFILE_PROVIDERS:
            active = ""
        notice = (params.get("msg") or [""])[0]
        body = gtp.setup_page_html(
            email,
            profiles,
            notice,
            app_origin=APP_ORIGIN,
            active_signin=active,
        )
        self._send(200, body, "text/html; charset=utf-8")

    def _setup_connect(self) -> None:
        email = self._require_active_tenant()
        if not email:
            return
        if self.command != "POST":
            self._redirect(f"{APP_ORIGIN}/setup")
            return
        length = int(self.headers.get("Content-Length") or "0")
        raw = self.rfile.read(length) if length else b""
        fields = urllib.parse.parse_qs(raw.decode("utf-8", errors="replace"))
        provider = (fields.get("provider") or [""])[0].strip().lower()
        mode = (fields.get("mode") or ["same"])[0].strip().lower()
        if provider not in tp.PROFILE_PROVIDERS:
            self._redirect(f"{APP_ORIGIN}/setup?msg={urllib.parse.quote('Unknown app.')}")
            return
        sp, err, _ = ensure_agent_container(email, refresh=True)
        if sp is None:
            self._send(503, f"Agent workspace unavailable: {err}\n".encode(), "text/plain")
            return
        out = gtp.sidecar_json(
            sp,
            "POST",
            f"/v1/profiles/{provider}/start",
            {"lenses_email": email, "mode": mode},
        )
        if not out.get("ok"):
            detail = str(out.get("error") or "Could not start sign-in.")
            self._redirect(f"{APP_ORIGIN}/setup?msg={urllib.parse.quote(detail)}")
            return
        _SETUP_SIGNIN[email] = provider
        self._redirect(f"{APP_ORIGIN}/setup?signin={urllib.parse.quote(provider)}")

    def _setup_signin(self, path: str, query: str) -> None:
        email = self._require_active_tenant()
        if not email:
            return
        rest = path[len("/setup/signin/") :].strip("/")
        parts = rest.split("/")
        if not parts or parts[0] not in tp.PROFILE_PROVIDERS:
            self._send(404, b"Not found\n", "text/plain")
            return
        provider = parts[0]
        sp = sidecar_port_for(email)
        if not sp:
            self._send(503, b"Profile service not ready\n", "text/plain")
            return
        action = parts[1] if len(parts) > 1 else ""
        if action == "view.png" and self.command == "GET":
            try:
                conn = HTTPConnection("127.0.0.1", sp, timeout=120)
                conn.request("GET", f"/v1/profiles/{provider}/screenshot")
                resp = conn.getresponse()
                png = resp.read()
                conn.close()
                self._send(resp.status, png, "image/png")
            except OSError:
                self._send(502, b"screenshot failed\n", "text/plain")
            return
        if action == "pointer" and self.command == "POST":
            body = self._read_json_body()
            out = gtp.sidecar_json(
                sp,
                "POST",
                f"/v1/profiles/{provider}/pointer",
                {"x": int(body.get("x") or 0), "y": int(body.get("y") or 0)},
            )
            self._send(200 if out.get("ok") else 400, json.dumps(out).encode(), "application/json")
            return
        if action == "done" and self.command == "POST":
            out = gtp.sidecar_json(
                sp,
                "POST",
                f"/v1/profiles/{provider}/confirm",
                {"lenses_email": email},
            )
            if out.get("ok"):
                gtp.sync_profiles_from_sidecar(sp, email, save_tenant_profiles)
                _SETUP_SIGNIN.pop(email, None)
                self._redirect(f"{APP_ORIGIN}/setup?msg={urllib.parse.quote('Connected.')}")
                return
            detail = str(out.get("error") or out.get("detail") or "Not connected yet.")
            self._redirect(
                f"{APP_ORIGIN}/setup?signin={urllib.parse.quote(provider)}&msg={urllib.parse.quote(detail)}"
            )
            return
        self._redirect(f"{APP_ORIGIN}/setup?signin={urllib.parse.quote(provider)}")

    def _gateway_tenant_profile(self, query: str) -> None:
        if PROFILE_API_SECRET:
            auth = self.headers.get("Authorization") or ""
            if auth != f"Bearer {PROFILE_API_SECRET}":
                self._send(401, b'{"ok":false,"error":"unauthorized"}\n', "application/json")
                return
        params = urllib.parse.parse_qs(query)
        email = (params.get("email") or [""])[0].strip().lower()
        provider = (params.get("provider") or [""])[0].strip().lower()
        if not _email_ok(email) or provider not in ("chatgpt", "gemini"):
            self._send(400, b'{"ok":false,"error":"bad_request"}\n', "application/json")
            return
        tenant = tenant_record(email)
        if not tenant or tenant.get("status") != "active":
            self._send(403, b'{"ok":false,"error":"tenant_not_active"}\n', "application/json")
            return
        _sp, err, _ = ensure_agent_container(email)
        if _sp is None:
            self._send(503, json.dumps({"ok": False, "error": err}).encode(), "application/json")
            return
        payload = gtp.tenant_profile_api_payload(
            tenant,
            cdp_host_port=cdp_port_for(email),
            provider=provider,
        )
        self._send(200, json.dumps(payload).encode(), "application/json")

    def _gateway_openwebui_models(self, query: str) -> None:
        if PROFILE_API_SECRET:
            auth = self.headers.get("Authorization") or ""
            if auth != f"Bearer {PROFILE_API_SECRET}":
                self._send(401, b'{"ok":false,"error":"unauthorized"}\n', "application/json")
                return
        params = urllib.parse.parse_qs(query)
        email = (params.get("email") or [""])[0].strip().lower()
        if not _email_ok(email):
            self._send(400, b'{"ok":false,"error":"bad_request"}\n', "application/json")
            return
        models = tp.openwebui_models_for_tenant(tenant_record(email))
        self._send(200, json.dumps({"ok": True, "email": email, "models": models}).encode(), "application/json")

    def _admin(self, query: str) -> None:
        email = _session_email(self)
        if not email:
            self._login_page("Sign in with the admin Google account to manage tenants.")
            return
        row = tenant_record(email)
        if not row or row.get("status") != "active":
            self._blocked(email, str((row or {}).get("status") or "pending"))
            return
        if not tenant_is_admin(email):
            body = "<h1>Admins only</h1><p>This account can use Lenses, but it cannot manage tenants.</p>"
            self._send(403, _page("Admins only", body), "text/html; charset=utf-8")
            return
        notice = ""
        if self.command == "POST":
            length = int(self.headers.get("Content-Length") or "0")
            raw = self.rfile.read(length) if length else b""
            fields = urllib.parse.parse_qs(raw.decode("utf-8", errors="replace"))
            target = (fields.get("email") or [""])[0]
            role = (fields.get("role") or ["member"])[0]
            status = (fields.get("status") or ["pending"])[0]
            notice = save_tenant(target, role, status, email)
            if not notice:
                self._redirect(f"{APP_ORIGIN}/admin?saved=1")
                return
        params = urllib.parse.parse_qs(query)
        if (params.get("saved") or [""])[0] == "1":
            notice = notice or "Saved."
        self._send(200, self._admin_html(email, notice), "text/html; charset=utf-8")

    def _admin_html(self, actor: str, notice: str) -> bytes:
        with _tenants_lock:
            rows = list(_read_tenants()["tenants"])
        order = {"pending": 0, "active": 1, "disabled": 2}
        rows.sort(key=lambda row: (order.get(str(row["status"]), 9), str(row["email"])))
        rendered = []
        for row in rows:
            email = str(row["email"])
            role = str(row["role"])
            status = str(row["status"])
            name = str(row.get("display_name") or "")
            github_login = str(row.get("github_login") or "")
            github_cell = html.escape(github_login) if github_login else "Not set"
            rendered.append(
                "<tr>"
                f"<td>{html.escape(email)}</td>"
                f"<td>{html.escape(name)}</td>"
                f"<td>{github_cell}</td>"
                "<td><form method=\"post\" action=\"/admin\">"
                f"<input type=\"hidden\" name=\"email\" value=\"{html.escape(email)}\">"
                "<select name=\"role\">"
                f"<option value=\"member\"{' selected' if role == 'member' else ''}>Member</option>"
                f"<option value=\"admin\"{' selected' if role == 'admin' else ''}>Admin</option>"
                "</select></td><td>"
                "<select name=\"status\">"
                f"<option value=\"pending\"{' selected' if status == 'pending' else ''}>Pending</option>"
                f"<option value=\"active\"{' selected' if status == 'active' else ''}>Active</option>"
                f"<option value=\"disabled\"{' selected' if status == 'disabled' else ''}>Disabled</option>"
                "</select></td><td><button type=\"submit\">Save</button></form></td></tr>"
            )
        note = f"<p class=\"note{' error' if notice and notice != 'Saved.' else ''}\">{html.escape(notice)}</p>" if notice else ""
        body = f"""
<h1>Tenant accounts</h1>
<p>Signed in as <strong>{html.escape(actor)}</strong>. Google accounts that are pending or missing from this list cannot sign in. Set a row to Active so that account can open Lenses. Each active account gets its own container. After sign-in, that person sets a GitHub profile at <a href="/account">/account</a>.</p>
{note}
<form method="post" action="/admin">
<p>
<label>Email <input type="email" name="email" required placeholder="name@example.com"></label>
<select name="role"><option value="member">Member</option><option value="admin">Admin</option></select>
<select name="status"><option value="active">Active</option><option value="pending">Pending</option><option value="disabled">Disabled</option></select>
<button type="submit">Add tenant</button>
</p>
</form>
<table>
<thead><tr><th>Email</th><th>Name</th><th>GitHub</th><th>Role</th><th>Status</th><th></th></tr></thead>
<tbody>
{''.join(rendered) or '<tr><td colspan="6">No tenants yet.</td></tr>'}
</tbody>
</table>
<p><a href="/studio/">Open Lenses</a> · <a href="/api/auth/logout">Sign out</a></p>
"""
        return _page("Tenant accounts", body)

    def _proxy(self, email: str) -> None:
        port, err, fresh = ensure_container(email)
        if port is None:
            self._send(503, f"Could not start your workspace container: {err}\n".encode(), "text/plain")
            return
        if fresh and not _wait_ready(port):
            self._send(503, b"Your workspace container is still starting. Reload in a few seconds.\n", "text/plain")
            return
        with _lock:
            row = _users.get(_user_key(email))
            if row:
                row["last"] = time.time()
        length = int(self.headers.get("Content-Length") or "0")
        body = self.rfile.read(length) if length else b""
        skip = {"host", "connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade", "content-length"}
        headers = {k: v for k, v in self.headers.items() if k.lower() not in skip}
        headers["Host"] = f"127.0.0.1:{port}"
        headers["Content-Length"] = str(len(body))
        try:
            conn = HTTPConnection("127.0.0.1", port, timeout=120)
            conn.request(self.command, self.path, body=body, headers=headers)
            resp = conn.getresponse()
        except OSError as exc:
            self._send(502, f"Workspace container unavailable: {exc}\n".encode(), "text/plain")
            return
        payload = resp.read()
        ctype = resp.getheader("Content-Type") or "application/octet-stream"
        if not resp.getheader("Content-Encoding"):
            payload = _inject_account_bar(payload, email, ctype)
        self.send_response(resp.status)
        for key, val in resp.getheaders():
            if key.lower() in skip or key.lower() == "content-length":
                continue
            self.send_header(key, val)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)
        conn.close()


def _inject_account_bar(payload: bytes, email: str, content_type: str) -> bytes:
    if "html" not in content_type.lower():
        return payload
    text = payload.decode("utf-8", errors="replace")
    marker = text.lower().find("<body")
    if marker < 0:
        return payload
    end = text.find(">", marker)
    if end < 0:
        return payload
    links = (
        "<a href=\"/wizards\" style=\"color:#fff;font-weight:600\">Setup wizards</a> · "
        "<a href=\"/wizards/code\" style=\"color:#fff\">Code workspace</a> · "
        "<a href=\"/wizards/breakdown\" style=\"color:#fff\">Requirements</a> · "
        "<a href=\"/setup\" style=\"color:#fff\">Connected apps</a> · "
        "<a href=\"/account\" style=\"color:#fff\">GitHub (optional)</a>"
    )
    if tenant_is_admin(email):
        links += " · <a href=\"/admin\" style=\"color:#fff\">Manage tenants</a>"
    bar = (
        "<div style=\"position:sticky;top:0;z-index:99999;background:#1c1915;color:#fff;"
        "font:14px/1.4 system-ui,sans-serif;padding:.45rem .8rem\">"
        f"Signed in as {html.escape(email)}. {links}</div>"
    )
    return (text[: end + 1] + bar + text[end + 1 :]).encode("utf-8")


def main() -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    env_file = Path(os.environ.get("LENSES_GATEWAY_OIDC_ENV", STATE_DIR / "oidc.env"))
    _load_env_file(env_file)
    _load_env_file(STATE_DIR / "profile-api.env")
    if load_oidc_config() is None:
        raise SystemExit(f"Missing Google OIDC settings in {env_file}")
    seed_admins()
    threading.Thread(target=_idle_reaper, daemon=True, name="lenses-user-idle").start()
    server = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    print(f"[lenses-gateway] http://{LISTEN_HOST}:{LISTEN_PORT}/ app={APP_ORIGIN} auth={AUTH_ORIGIN}")
    server.serve_forever()


if __name__ == "__main__":
    main()
