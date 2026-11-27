#!/usr/bin/env python3
"""Time the requirements list read model against a workspace. Read-only.

Usage (from the forge-lenses repository root):

    python3 scripts/fl-clear-ui-pdca/measure-requirements-list.py /path/to/workspace [runs]

Prints the number of repositories and requirements found, how many repositories could not be
read, and the wall time of each run. Used at gates to judge how often the Studio may poll.
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from lenses.requirements.read_model import build_requirements_list  # noqa: E402


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    root = Path(sys.argv[1]).expanduser().resolve()
    runs = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    for index in range(runs):
        started = time.perf_counter()
        payload = build_requirements_list(root)
        elapsed = time.perf_counter() - started
        print(
            f"run {index + 1}: {elapsed:.2f} s, "
            f"{len(payload.get('repos', []))} repositories, "
            f"{len(payload.get('requirements', []))} requirements, "
            f"{len(payload.get('errors', []))} unreadable"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
