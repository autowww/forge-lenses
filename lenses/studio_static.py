"""Serve the Lenses Studio React shell from ``lenses/static/studio/``."""

from __future__ import annotations

from pathlib import Path

_STUDIO_STATIC_SUFFIXES = frozenset(
    {
        ".css",
        ".js",
        ".map",
        ".json",
        ".woff",
        ".woff2",
        ".ttf",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".webp",
        ".svg",
        ".ico",
        ".webmanifest",
    }
)


def studio_static_root(lenses_repo_root: Path) -> Path:
    return (lenses_repo_root / "lenses" / "static" / "studio").resolve()


def safe_studio_static_file(lenses_repo_root: Path, url_path: str) -> Path | None:
    """Map ``/studio/…`` to a file under ``lenses/static/studio/``."""
    path_only = url_path.split("?", 1)[0]
    if path_only == "/studio":
        path_only = "/studio/"
    if not path_only.startswith("/studio/"):
        return None
    rest = path_only[len("/studio/") :].lstrip("/").replace("\\", "/")
    if not rest:
        rest = "index.html"
    if ".." in rest.split("/"):
        return None
    static_root = studio_static_root(lenses_repo_root)
    if not static_root.is_dir():
        return None
    candidate = (static_root / rest).resolve()
    try:
        candidate.relative_to(static_root)
    except ValueError:
        return None
    if not candidate.is_file():
        return None
    return candidate


def studio_spa_index_fallback(lenses_repo_root: Path, url_path: str) -> Path | None:
    """When no file exists for ``/studio/…``, serve ``index.html`` for client routing."""
    path_only = url_path.split("?", 1)[0]
    if path_only == "/studio":
        return None
    if not path_only.startswith("/studio/"):
        return None
    rest = path_only[len("/studio/") :].lstrip("/").replace("\\", "/")
    if ".." in rest.split("/"):
        return None
    static_root = studio_static_root(lenses_repo_root)
    if not static_root.is_dir() or not rest:
        return None
    candidate = (static_root / rest).resolve()
    try:
        candidate.relative_to(static_root)
    except ValueError:
        return None
    if candidate.is_file():
        return None
    if candidate.suffix.lower() in _STUDIO_STATIC_SUFFIXES:
        return None
    index_html = (static_root / "index.html").resolve()
    try:
        index_html.relative_to(static_root)
    except ValueError:
        return None
    if index_html.is_file():
        return index_html
    return None


def studio_static_cache_control(rel: str) -> str:
    base = rel.rsplit("/", 1)[-1].lower()
    if base in ("index.html", "studio-build-meta.json"):
        return "no-store, must-revalidate"
    if rel.startswith("assets/"):
        return "public, max-age=31536000, immutable"
    return "no-cache, must-revalidate"


def studio_static_rel_path(url_path: str) -> str | None:
    path_only = url_path.split("?", 1)[0]
    if path_only == "/studio":
        path_only = "/studio/"
    if not path_only.startswith("/studio/"):
        return None
    rest = path_only[len("/studio/") :].lstrip("/").replace("\\", "/")
    return rest or "index.html"
