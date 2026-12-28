"""Load and dump YAML for workspace sync catalogs and runs."""

from __future__ import annotations

from pathlib import Path
from typing import Any


class YamlError(ValueError):
    """Raised when YAML is missing, invalid, or fails schema checks."""


def load_yaml(path: Path) -> Any:
    try:
        import yaml
    except ImportError as exc:
        raise YamlError("PyYAML is required to read workspace sync catalogs") from exc
    if not path.is_file():
        raise YamlError(f"missing yaml: {path}")
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001 — surface parse errors as YamlError
        raise YamlError(f"invalid yaml {path}: {exc}") from exc
    return data


def dump_yaml(path: Path, data: Any) -> None:
    try:
        import yaml
    except ImportError as exc:
        raise YamlError("PyYAML is required to write workspace sync runs") from exc
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        yaml.safe_dump(data, sort_keys=False, allow_unicode=True),
        encoding="utf-8",
    )
