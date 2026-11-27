"""Generated API route catalog structure (``docs/generated/api-routes.json``)."""

from __future__ import annotations

import json
import sys
import threading
from http.client import HTTPConnection
from pathlib import Path

import pytest

from clear_ui_ws import build_workspace, use_file_check_validate

REPO_ROOT = Path(__file__).resolve().parent.parent
CATALOG = REPO_ROOT / "docs" / "generated" / "api-routes.json"
MD = REPO_ROOT / "docs" / "generated" / "api-routes.md"
OPENAPI = REPO_ROOT / "docs" / "generated" / "openapi.json"
_DEV_ORIGIN = "http://127.0.0.1:5173"
_ALLOW_HEADERS = "Content-Type, Accept, Cookie, Idempotency-Key"
_GEN = REPO_ROOT / "generator"
sys.path.insert(0, str(_GEN))

from export_api_routes_docs import build_catalog  # noqa: E402


@pytest.mark.skipif(not CATALOG.is_file(), reason="generated api-routes.json missing")
def test_committed_api_routes_matches_serve_py() -> None:
    assert json.loads(CATALOG.read_text(encoding="utf-8")) == build_catalog()


def test_catalog_families_cover_routes() -> None:
    cat = build_catalog()
    assert cat.get("version") == 1
    routes = cat["routes"]
    families = cat["families"]
    assert isinstance(routes, list)
    assert isinstance(families, dict)
    assert len(routes) == cat["route_count"]
    for r in routes:
        fam = r["family"]
        assert fam in families
        assert r["method"] in families[fam]


@pytest.mark.skipif(not MD.is_file(), reason="generated api-routes.md missing")
def test_api_routes_markdown_has_family_sections() -> None:
    cat = build_catalog()
    md_text = MD.read_text(encoding="utf-8")
    for fam in cat["families"]:
        assert f"### `{fam}`" in md_text


def test_every_requirements_route_is_listed() -> None:
    from lenses.requirements.mutations import _ROUTES

    cat = build_catalog()
    routes = cat["routes"]
    assert isinstance(routes, list)
    signatures = {(row["method"], row["signature"]) for row in routes}
    assert ("GET", "/api/requirements") in signatures
    assert ("GET", "/api/requirements/<key>") in signatures
    assert ("POST", "/api/requirements") in signatures
    for route in _ROUTES:
        wanted = ("POST", f"/api/requirements/<key>/{route}")
        assert wanted in signatures, f"action path absent: {wanted[1]}"


def test_openapi_matches_the_catalog() -> None:
    from export_openapi import build_openapi_spec_from_disk

    assert json.loads(OPENAPI.read_text(encoding="utf-8")) == build_openapi_spec_from_disk()


def _options(port: int) -> tuple[int, str | None]:
    connection = HTTPConnection("127.0.0.1", port)
    connection.request("OPTIONS", "/api/requirements", headers={"Origin": _DEV_ORIGIN})
    response = connection.getresponse()
    status = response.status
    allow = response.getheader("Access-Control-Allow-Headers")
    response.read()
    connection.close()
    return status, allow


def test_dev_preflight_allows_the_idempotency_header(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    use_file_check_validate(monkeypatch)
    wr = build_workspace(tmp_path / "ws")
    (wr / ".lenses-local").mkdir(parents=True, exist_ok=True)
    from lenses.auth_session import SessionManager
    from lenses.serve import LensesHandler

    LensesHandler.workspace_root = wr
    LensesHandler.registry = {}
    LensesHandler.expected_github_login = None
    LensesHandler.session_manager = SessionManager(wr)
    from http.server import ThreadingHTTPServer

    server = ThreadingHTTPServer(("127.0.0.1", 0), LensesHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        monkeypatch.setenv("LENSES_ALLOW_DEV_CORS", "1")
        status, allow = _options(port)
        assert status == 204
        assert allow == _ALLOW_HEADERS
        monkeypatch.delenv("LENSES_ALLOW_DEV_CORS", raising=False)
        status, _allow = _options(port)
        assert status == 404
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=10)
