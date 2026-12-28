"""Load, merge, and validate workspace sync YAML catalogs."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

from lenses.workspace_sync.yaml_io import YamlError, load_yaml

CATALOG_DIR = Path(__file__).resolve().parent / "catalog"
SECRET_RUNNER_KEYS = frozenset(
    {"token", "bearer", "password", "secret", "authorization", "api_key"}
)


def _as_dict(raw: Any, label: str) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise YamlError(f"{label} must be a mapping")
    return raw


def _index_by_id(rows: Any, label: str) -> dict[str, dict[str, Any]]:
    if not isinstance(rows, list):
        raise YamlError(f"{label} must be a list")
    out: dict[str, dict[str, Any]] = {}
    for row in rows:
        if not isinstance(row, dict) or not str(row.get("id") or "").strip():
            raise YamlError(f"{label} entries need an id")
        pid = str(row["id"]).strip()
        if pid in out:
            raise YamlError(f"duplicate {label} id: {pid}")
        out[pid] = row
    return out


def validate_catalog(schema: dict[str, Any], catalog: dict[str, Any]) -> None:
    kinds = set(schema.get("allowed_kinds") or [])
    runners = set(schema.get("allowed_runners") or [])
    faults = set(schema.get("allowed_on_fault") or [])
    required = list(schema.get("required_procedure_keys") or [])
    mutating = set(schema.get("mutating_kinds") or [])
    procedures = catalog.get("procedures") or {}
    campaigns = catalog.get("campaigns") or {}
    if not procedures:
        raise YamlError("catalog has no procedures")
    for pid, proc in procedures.items():
        for key in required:
            if key not in proc:
                raise YamlError(f"procedure {pid} missing {key}")
        kind = str(proc.get("kind") or "")
        if kind not in kinds:
            raise YamlError(f"procedure {pid} has unknown kind {kind}")
        runner = proc.get("runner")
        if not isinstance(runner, dict):
            raise YamlError(f"procedure {pid} runner must be a mapping")
        rtype = str(runner.get("type") or "")
        if rtype not in runners:
            raise YamlError(f"procedure {pid} has unknown runner {rtype}")
        on_fault = str(proc.get("on_fault") or "stop")
        if on_fault not in faults:
            raise YamlError(f"procedure {pid} has unknown on_fault {on_fault}")
        if kind in mutating and kind != "rollback":
            rb = proc.get("rollback")
            if not isinstance(rb, dict) or not str(rb.get("procedure") or "").strip():
                raise YamlError(f"mutating procedure {pid} needs rollback.procedure")
            rb_id = str(rb["procedure"]).strip()
            if rb_id not in procedures:
                raise YamlError(f"procedure {pid} rollback {rb_id} is missing")
    for cid, camp in campaigns.items():
        steps = camp.get("steps")
        if not isinstance(steps, list) or not steps:
            raise YamlError(f"campaign {cid} needs steps")
        for step in steps:
            if str(step) not in procedures:
                raise YamlError(f"campaign {cid} references unknown procedure {step}")


def _merge_overlay(base: dict[str, Any], overlay: dict[str, Any]) -> dict[str, Any]:
    out = copy.deepcopy(base)
    if isinstance(overlay.get("park_repos"), list):
        out["park_repos"] = [str(x) for x in overlay["park_repos"]]
    if isinstance(overlay.get("skip_procedures"), list):
        out["skip_procedures"] = [str(x) for x in overlay["skip_procedures"]]
    if isinstance(overlay.get("private_sites"), list):
        out["private_sites"] = [str(x) for x in overlay["private_sites"]]
    if "market_skip_backup" in overlay:
        out["market_skip_backup"] = bool(overlay.get("market_skip_backup"))
    if isinstance(overlay.get("procedures"), list):
        indexed = _index_by_id(overlay["procedures"], "overlay procedures")
        out["procedures"].update(indexed)
    if isinstance(overlay.get("campaigns"), list):
        indexed = _index_by_id(overlay["campaigns"], "overlay campaigns")
        out["campaigns"].update(indexed)
    return out


def load_catalog(
    lenses_repo_root: Path,
    workspace_root: Path,
) -> dict[str, Any]:
    schema = _as_dict(load_yaml(CATALOG_DIR / "schema.yaml"), "schema")
    procedures = _index_by_id(
        _as_dict(load_yaml(CATALOG_DIR / "procedures.yaml"), "procedures").get("procedures"),
        "procedures",
    )
    campaigns = _index_by_id(
        _as_dict(load_yaml(CATALOG_DIR / "campaigns.yaml"), "campaigns").get("campaigns"),
        "campaigns",
    )
    catalog: dict[str, Any] = {
        "schema": str(schema.get("schema") or "lenses-workspace-sync-v1"),
        "procedures": procedures,
        "campaigns": campaigns,
        "park_repos": [],
        "skip_procedures": [],
        "private_sites": [
            "forge-fleet-website",
            "forge-lcdl-website",
            "forge-lenses-website",
            "forge-platform-website",
            "forge-dark-factory-website",
            "forge-intelligence-website",
            "forge-sti-website",
            "forge-universe",
            "capablio-website",
        ],
        "market_skip_backup": True,
        "schema_doc": schema,
    }
    workspace_file = workspace_root / "lenses-workspace-sync.yaml"
    overlay_file = workspace_root / ".lenses-local" / "workspace-sync" / "overlay.yaml"
    for path in (workspace_file, overlay_file):
        if path.is_file():
            catalog = _merge_overlay(catalog, _as_dict(load_yaml(path), str(path)))
    validate_catalog(schema, catalog)
    catalog["lenses_repo_root"] = str(lenses_repo_root)
    catalog["workspace_root"] = str(workspace_root)
    return catalog


def _strip_secrets(value: Any) -> Any:
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            if str(k).lower() in SECRET_RUNNER_KEYS:
                continue
            out[k] = _strip_secrets(v)
        return out
    if isinstance(value, list):
        return [_strip_secrets(v) for v in value]
    return value


def public_catalog(catalog: dict[str, Any]) -> dict[str, Any]:
    procedures = []
    for proc in catalog["procedures"].values():
        procedures.append(_strip_secrets(copy.deepcopy(proc)))
    campaigns = [_strip_secrets(copy.deepcopy(c)) for c in catalog["campaigns"].values()]
    return {
        "ok": True,
        "schema": catalog.get("schema"),
        "procedures": procedures,
        "campaigns": campaigns,
        "park_repos": list(catalog.get("park_repos") or []),
        "skip_procedures": list(catalog.get("skip_procedures") or []),
        "private_sites": list(catalog.get("private_sites") or []),
        "market_skip_backup": bool(catalog.get("market_skip_backup", True)),
    }
