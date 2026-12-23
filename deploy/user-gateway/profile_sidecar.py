#!/usr/bin/env python3
"""Per-tenant browser profiles under /workspace/.profiles (Cursor, ChatGPT, Gemini)."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

WORKSPACE = Path(os.environ.get("LENSES_WORKSPACE_ROOT", "/workspace"))
LISTEN_HOST = os.environ.get("LENSES_PROFILE_SIDECAR_HOST", "0.0.0.0")
LISTEN_PORT = int(os.environ.get("LENSES_PROFILE_SIDECAR_PORT", "8081"))
CDP_PORT = int(os.environ.get("LENSES_PROFILE_CDP_PORT", "9222"))
PROFILE_IDLE_SEC = int(os.environ.get("LENSES_PROFILE_IDLE_SEC", "600"))
CHROMIUM_PATH = os.environ.get("LENSES_CHROMIUM_PATH", "").strip()

PROVIDERS = ("cursor", "chatgpt", "gemini")
_LOGIN_URLS = {
    "chatgpt": "https://chatgpt.com/",
    "gemini": "https://gemini.google.com/",
    "cursor": "https://cursor.com/",
}

_lock = threading.Lock()
_sessions: dict[str, dict[str, Any]] = {}
_browser_proc: subprocess.Popen[str] | None = None
_active_provider: str = ""


def _profile_dir(provider: str) -> Path:
    return WORKSPACE / ".profiles" / provider


def _state_path(provider: str) -> Path:
    return _profile_dir(provider) / "state.json"


def read_state(provider: str) -> dict[str, str]:
    path = _state_path(provider)
    if not path.is_file():
        return {"status": "missing", "signin_email": ""}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"status": "missing", "signin_email": ""}
    if not isinstance(raw, dict):
        return {"status": "missing", "signin_email": ""}
    status = str(raw.get("status") or "missing").strip().lower()
    if status not in ("missing", "pending", "connected"):
        status = "missing"
    return {
        "status": status,
        "signin_email": str(raw.get("signin_email") or "").strip().lower(),
    }


def write_state(provider: str, status: str, signin_email: str = "") -> None:
    root = _profile_dir(provider)
    root.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": status,
        "signin_email": signin_email.strip().lower(),
        "updated_at": time.time(),
    }
    tmp = _state_path(provider).with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    tmp.replace(_state_path(provider))


def all_status() -> dict[str, dict[str, str]]:
    return {p: read_state(p) for p in PROVIDERS}


def _chromium_exe() -> str:
    if CHROMIUM_PATH and Path(CHROMIUM_PATH).is_file():
        return CHROMIUM_PATH
    for name in ("chromium", "chromium-browser", "google-chrome"):
        path = shutil.which(name)
        if path:
            return path
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        return pw.chromium.executable_path


def _stop_browser() -> None:
    global _browser_proc, _active_provider
    proc = _browser_proc
    _browser_proc = None
    _active_provider = ""
    if proc and proc.poll() is None:
        try:
            proc.terminate()
            proc.wait(timeout=8)
        except (OSError, subprocess.TimeoutExpired):
            try:
                proc.kill()
            except OSError:
                pass


def _cdp_alive() -> bool:
    import urllib.request

    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{CDP_PORT}/json/version", timeout=2) as resp:
            return resp.status == 200
    except OSError:
        return False


def _ensure_browser(provider: str) -> None:
    global _browser_proc, _active_provider
    if _browser_proc and _browser_proc.poll() is None and _active_provider == provider and _cdp_alive():
        return
    _stop_browser()
    user_data = _profile_dir(provider) / "chromium"
    user_data.mkdir(parents=True, exist_ok=True)
    exe = _chromium_exe()
    args = [
        exe,
        f"--remote-debugging-port={CDP_PORT}",
        f"--user-data-dir={user_data}",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--window-size=1280,900",
    ]
    if os.environ.get("LENSES_PROFILE_HEADLESS", "1").strip() not in ("0", "false", "no"):
        args.append("--headless=new")
    proc = subprocess.Popen(
        args,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        text=True,
    )
    deadline = time.time() + 20
    while time.time() < deadline:
        if _cdp_alive():
            break
        if proc.poll() is not None:
            raise RuntimeError("chromium exited before CDP was ready")
        time.sleep(0.2)
    if not _cdp_alive():
        raise RuntimeError("chromium CDP did not start")
    _browser_proc = proc
    _active_provider = provider


def _pw_page(provider: str):
    from playwright.sync_api import sync_playwright

    _ensure_browser(provider)
    pw = sync_playwright().start()
    browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{CDP_PORT}")
    if browser.contexts:
        ctx = browser.contexts[0]
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
    else:
        ctx = browser.new_context()
        page = ctx.new_page()
    return pw, browser, page


def _click_google_sign_in(page: Any, *, login_hint: str) -> None:
    for selector in (
        "button:has-text('Continue with Google')",
        "button:has-text('Sign in with Google')",
        "a:has-text('Continue with Google')",
        "a:has-text('Sign in with Google')",
        "[data-provider='google']",
    ):
        try:
            loc = page.locator(selector).first
            if loc.count() and loc.is_visible():
                loc.click(timeout=8000)
                page.wait_for_timeout(1500)
                break
        except Exception:
            continue
    if login_hint and "accounts.google.com" in (page.url or ""):
        url = page.url
        if "login_hint=" not in url:
            hint = urllib.parse.quote(login_hint)
            join = "&" if "?" in url else "?"
            try:
                page.goto(f"{url}{join}login_hint={hint}", wait_until="domcontentloaded", timeout=30000)
            except Exception:
                pass


def _signed_in(page: Any, provider: str) -> bool:
    url = (page.url or "").lower()
    if provider == "chatgpt":
        if "chatgpt.com" in url and "auth" not in url:
            try:
                if page.locator("div[contenteditable='true']").first.is_visible():
                    return True
            except Exception:
                pass
        return "chatgpt.com" in url and "/auth" not in url
    if provider == "gemini":
        return "gemini.google.com" in url and "/app" in url
    if provider == "cursor":
        return "cursor.com" in url and "authenticator" not in url and "login" not in url
    return False


def start_sign_in(provider: str, *, lenses_email: str, mode: str) -> dict[str, Any]:
    if provider not in PROVIDERS:
        return {"ok": False, "error": "unknown_provider"}
    login_hint = lenses_email if mode != "different" else ""
    write_state(provider, "pending", login_hint or "")
    pw = browser = None
    try:
        pw, browser, page = _pw_page(provider)
        start_url = _LOGIN_URLS[provider]
        page.goto(start_url, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(2000)
        _click_google_sign_in(page, login_hint=login_hint)
        with _lock:
            _sessions[provider] = {
                "started": time.time(),
                "lenses_email": lenses_email,
                "mode": mode,
                "login_hint": login_hint,
            }
        return {
            "ok": True,
            "status": "pending",
            "provider": provider,
            "message": "Finish Google sign-in in the guided window, then return here.",
        }
    except Exception as exc:
        write_state(provider, "missing", "")
        return {"ok": False, "error": str(exc)[:300]}
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass


def capture_screenshot(provider: str) -> bytes:
    pw = browser = None
    try:
        pw, browser, page = _pw_page(provider)
        if provider in _sessions and not _signed_in(page, provider):
            page.goto(_LOGIN_URLS[provider], wait_until="domcontentloaded", timeout=45000)
            time.sleep(1)
        shot = page.screenshot(type="png", full_page=False)
        return shot or b""
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass


def pointer_event(provider: str, x: int, y: int) -> dict[str, Any]:
    pw = browser = None
    try:
        pw, browser, page = _pw_page(provider)
        page.mouse.click(x, y)
        return {"ok": True}
    except Exception as exc:
        return {"ok": False, "error": str(exc)[:200]}
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass


def confirm_sign_in(provider: str, *, lenses_email: str) -> dict[str, Any]:
    pw = browser = None
    try:
        pw, browser, page = _pw_page(provider)
        if not _signed_in(page, provider):
            return {"ok": False, "error": "not_signed_in_yet", "detail": "Complete Google sign-in first."}
        hint = ""
        sess = _sessions.get(provider) or {}
        if str(sess.get("mode") or "") != "different":
            hint = lenses_email
        else:
            hint = lenses_email
        write_state(provider, "connected", hint or lenses_email)
        with _lock:
            _sessions.pop(provider, None)
        return {
            "ok": True,
            "status": "connected",
            "signin_email": hint or lenses_email,
            "provider": provider,
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)[:300]}
    finally:
        try:
            if browser:
                browser.close()
        except Exception:
            pass
        try:
            if pw:
                pw.stop()
        except Exception:
            pass


def cdp_url_for_gateway() -> str:
    return f"http://127.0.0.1:{CDP_PORT}"


def _idle_reaper() -> None:
    while True:
        time.sleep(45)
        with _lock:
            if not _sessions and not _browser_proc:
                continue
            stale = False
            for sess in _sessions.values():
                if time.time() - float(sess.get("started") or 0) > PROFILE_IDLE_SEC:
                    stale = True
                    break
            if stale or (not _sessions and _browser_proc):
                _sessions.clear()
        if stale or (_browser_proc and not _sessions):
            _stop_browser()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[profile-sidecar] {self.address_string()} {fmt % args}")

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return {}
        return data if isinstance(data, dict) else {}

    def do_GET(self) -> None:  # noqa: N802
        path = urllib.parse.urlparse(self.path).path.rstrip("/") or "/"
        if path == "/health":
            self._send(200, b'{"ok":true,"service":"lenses-profile-sidecar"}\n', "application/json")
            return
        if path == "/v1/profiles/status":
            body = json.dumps({"ok": True, "profiles": all_status()}).encode()
            self._send(200, body, "application/json")
            return
        m = re.fullmatch(r"/v1/profiles/([^/]+)/screenshot", path)
        if m:
            provider = m.group(1)
            try:
                png = capture_screenshot(provider)
            except Exception as exc:
                self._send(502, json.dumps({"ok": False, "error": str(exc)}).encode(), "application/json")
                return
            self._send(200, png, "image/png")
            return
        if path == "/v1/cdp":
            body = json.dumps({"ok": True, "cdp_url": cdp_url_for_gateway()}).encode()
            self._send(200, body, "application/json")
            return
        self._send(404, b"Not found\n", "text/plain")

    def do_POST(self) -> None:  # noqa: N802
        path = urllib.parse.urlparse(self.path).path.rstrip("/") or "/"
        body = self._read_json()
        m = re.fullmatch(r"/v1/profiles/([^/]+)/start", path)
        if m:
            provider = m.group(1)
            lenses_email = str(body.get("lenses_email") or "").strip().lower()
            mode = str(body.get("mode") or "same").strip().lower()
            if mode not in ("same", "different"):
                mode = "same"
            out = start_sign_in(provider, lenses_email=lenses_email, mode=mode)
            code = 200 if out.get("ok") else 502
            self._send(code, json.dumps(out).encode(), "application/json")
            return
        m = re.fullmatch(r"/v1/profiles/([^/]+)/confirm", path)
        if m:
            provider = m.group(1)
            lenses_email = str(body.get("lenses_email") or "").strip().lower()
            out = confirm_sign_in(provider, lenses_email=lenses_email)
            code = 200 if out.get("ok") else 400
            self._send(code, json.dumps(out).encode(), "application/json")
            return
        m = re.fullmatch(r"/v1/profiles/([^/]+)/pointer", path)
        if m:
            provider = m.group(1)
            out = pointer_event(provider, int(body.get("x") or 0), int(body.get("y") or 0))
            code = 200 if out.get("ok") else 400
            self._send(code, json.dumps(out).encode(), "application/json")
            return
        self._send(404, b"Not found\n", "text/plain")


def main() -> None:
    WORKSPACE.mkdir(parents=True, exist_ok=True)
    threading.Thread(target=_idle_reaper, daemon=True, name="profile-idle").start()
    server = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    print(f"[profile-sidecar] http://{LISTEN_HOST}:{LISTEN_PORT}/ workspace={WORKSPACE}")
    server.serve_forever()


if __name__ == "__main__":
    main()