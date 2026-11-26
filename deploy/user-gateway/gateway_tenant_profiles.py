"""Gateway routes and UI for in-container Google profiles."""

from __future__ import annotations

import html
import json
import time
import urllib.parse
from http.client import HTTPConnection
from typing import Any, Callable

from tenant_profiles import (
    PROFILE_PROVIDERS,
    default_profiles,
    normalize_profiles,
    provider_label,
    profile_connected,
)

APP_SETUP_PATH = "/setup"


def sync_profiles_from_sidecar(sidecar_port: int, email: str, save_fn: Callable[[str, dict[str, dict[str, str]]], None]) -> dict[str, dict[str, str]]:
    profiles = default_profiles()
    try:
        conn = HTTPConnection("127.0.0.1", sidecar_port, timeout=15)
        conn.request("GET", "/v1/profiles/status")
        resp = conn.getresponse()
        raw = resp.read()
        conn.close()
        if resp.status != 200:
            return profiles
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("profiles"), dict):
            return profiles
        profiles = normalize_profiles(data["profiles"])
        save_fn(email, profiles)
    except (OSError, json.JSONDecodeError, ValueError):
        pass
    return profiles


def sidecar_json(sidecar_port: int, method: str, path: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    try:
        conn = HTTPConnection("127.0.0.1", sidecar_port, timeout=120)
        payload = b""
        headers: dict[str, str] = {}
        if body is not None:
            payload = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
            headers["Content-Length"] = str(len(payload))
        conn.request(method, path, body=payload, headers=headers)
        resp = conn.getresponse()
        raw = resp.read()
        conn.close()
        return json.loads(raw.decode("utf-8")) if raw else {}
    except (OSError, json.JSONDecodeError, ValueError):
        return {"ok": False, "error": "sidecar_unreachable"}


def setup_page_html(
    email: str,
    profiles: dict[str, dict[str, str]],
    notice: str,
    *,
    app_origin: str,
    active_signin: str = "",
) -> bytes:
    rows: list[str] = []
    for provider in PROFILE_PROVIDERS:
        row = profiles.get(provider) or {"status": "missing", "signin_email": ""}
        status = str(row.get("status") or "missing")
        signin = str(row.get("signin_email") or "")
        status_text = status.title()
        if status == "connected" and signin:
            status_text = f"Connected ({html.escape(signin)})"
        rows.append(
            "<tr>"
            f"<td><strong>{html.escape(provider_label(provider))}</strong></td>"
            f"<td>{status_text}</td>"
            "<td>"
            f'<form method="post" action="/setup/connect" style="display:inline">'
            f'<input type="hidden" name="provider" value="{html.escape(provider)}">'
            f'<input type="hidden" name="mode" value="same">'
            '<button type="submit">Continue with Google</button></form> '
            f'<form method="post" action="/setup/connect" style="display:inline">'
            f'<input type="hidden" name="provider" value="{html.escape(provider)}">'
            f'<input type="hidden" name="mode" value="different">'
            '<button type="submit">Use a different Google account</button></form>'
            "</td></tr>"
        )
    note = f'<p class="note">{html.escape(notice)}</p>' if notice else ""
    signin_panel = ""
    if active_signin in PROFILE_PROVIDERS:
        signin_panel = f"""
<h2>Finish {html.escape(provider_label(active_signin))} sign-in</h2>
<p>Click the screenshot where Google or the provider asks you to sign in. When you see your signed-in home screen, press Done.</p>
<p><img id="shot" src="/setup/signin/{html.escape(active_signin)}/view.png?t={int(time.time())}" alt="Sign-in view" style="max-width:100%;border:1px solid #ccc;cursor:crosshair" /></p>
<script>
const img = document.getElementById('shot');
img?.addEventListener('click', (ev) => {{
  const r = img.getBoundingClientRect();
  const x = Math.round((ev.clientX - r.left) * (img.naturalWidth / r.width));
  const y = Math.round((ev.clientY - r.top) * (img.naturalHeight / r.height));
  fetch('/setup/signin/{active_signin}/pointer', {{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify({{x,y}})}});
  setTimeout(() => {{ img.src = '/setup/signin/{active_signin}/view.png?t=' + Date.now(); }}, 400);
}});
</script>
<form method="post" action="/setup/signin/{html.escape(active_signin)}/done">
  <button type="submit">Done — I finished Google sign-in</button>
</form>
<p><a href="/setup">Back to checklist</a></p>
"""
    body = f"""
<h1>Connected apps</h1>
<p>Signed in to Lenses as <strong>{html.escape(email)}</strong>. Connect each app with Google inside your private workspace. Nothing here asks for API keys or usernames.</p>
{note}
<table>
<thead><tr><th>App</th><th>Status</th><th></th></tr></thead>
<tbody>{''.join(rows)}</tbody>
</table>
<p><a href="{html.escape(app_origin)}/wizards">Setup wizards</a> · <a href="{html.escape(app_origin)}/studio/">Open Lenses</a> · <a href="{html.escape(app_origin)}/account">GitHub (optional)</a> · <a href="https://webui.forgedc.net">Open WebUI</a></p>
{signin_panel}
"""
    doc = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Connected apps</title>
<style>
body {{ font-family: Georgia, serif; background:#f4f1ea; color:#1c1915; margin:0; }}
main {{ max-width: 56rem; margin: 6vh auto; padding: 2rem; background:#fff; border:1px solid #ddd; }}
a.button, button {{ display:inline-block; margin:.2rem .3rem 0 0; background:#1c1915; color:#fff; padding:.55rem 1rem; text-decoration:none; border:0; font:inherit; cursor:pointer; }}
table {{ width:100%; border-collapse:collapse; margin-top:1rem; }}
th, td {{ text-align:left; padding:.5rem .3rem; border-bottom:1px solid #e6e1d6; vertical-align:top; }}
.note {{ background:#f4f1ea; padding:.6rem .8rem; }}
</style></head><body><main>{body}</main></body></html>"""
    return doc.encode("utf-8")


def tenant_profile_api_payload(
    tenant: dict[str, Any] | None,
    *,
    cdp_host_port: int | None,
    provider: str,
) -> dict[str, Any]:
    if not tenant or not profile_connected(tenant, provider):
        return {
            "ok": True,
            "connected": False,
            "provider": provider,
            "detail": f"Connect {provider_label(provider)} in Lenses at {APP_SETUP_PATH}",
        }
    cdp = f"http://127.0.0.1:{cdp_host_port}" if cdp_host_port else ""
    return {
        "ok": True,
        "connected": True,
        "provider": provider,
        "signin_email": normalize_profiles(tenant.get("profiles")).get(provider, {}).get("signin_email", ""),
        "cdp_url": cdp,
    }