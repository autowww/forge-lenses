"""Reverse-proxy Wiki.js for same-origin Studio access."""

from __future__ import annotations

import urllib.error
import urllib.request
from typing import Any

from lenses.wikijs.sidecar import sidecar_base_url, wikijs_enabled


def proxy_wikijs_request(
    *,
    method: str,
    subpath: str,
    query: str = "",
    body: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> dict[str, Any]:
    if not wikijs_enabled():
        return {"ok": False, "error": "wikijs_disabled", "status": 503}
    base = sidecar_base_url().rstrip("/")
    path = subpath.lstrip("/")
    url = f"{base}/{path}" if path else base
    if query:
        url = f"{url}?{query.lstrip('?')}"
    req_headers = {"Host": "127.0.0.1"}
    if headers:
        for k, v in headers.items():
            lk = k.lower()
            if lk in ("host", "connection", "content-length"):
                continue
            req_headers[k] = v
    data = body if method.upper() not in ("GET", "HEAD") else None
    request = urllib.request.Request(url, data=data, headers=req_headers, method=method.upper())
    try:
        with urllib.request.urlopen(request, timeout=30.0) as resp:
            payload = resp.read()
            out_headers = {k: v for k, v in resp.headers.items()}
            return {
                "ok": True,
                "status": resp.getcode(),
                "headers": out_headers,
                "body": payload,
            }
    except urllib.error.HTTPError as exc:
        payload = exc.read()
        return {
            "ok": False,
            "status": exc.code,
            "headers": dict(exc.headers.items()),
            "body": payload,
            "error": "wikijs_http_error",
        }
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        return {"ok": False, "error": "sidecar_down", "status": 503, "detail": str(exc)}
