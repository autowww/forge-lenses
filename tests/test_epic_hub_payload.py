"""Epic hub payload shape tests."""

from __future__ import annotations

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from lenses.epic_spec_board import build_epic_hub_payload

CHARGE = """---
date: 2026-09-21
---

## Active Epics

| # | id | OpenSpec change | status | actor |
|---|-----|-----------------|--------|-------|
"""

WBS = """#### Epic: M1E10 — Hub payload epic
"""


class EpicHubPayloadTests(unittest.TestCase):
    def test_hub_includes_dual_wiki_and_apply_run(self) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        repo = root / "proj"
        repo.mkdir()
        wbs = repo / "WBS.md"
        wbs.write_text(WBS, encoding="utf-8")
        charge = repo / "forge" / "charge.md"
        charge.parent.mkdir(parents=True)
        charge.write_text(
            CHARGE + "| 1 | [M1E10](WBS.md) | [epic-m1e10](../openspec/changes/epic-m1e10/) | in progress | eng |\n",
            encoding="utf-8",
        )
        change = repo / "openspec" / "changes" / "epic-m1e10"
        change.mkdir(parents=True)
        (change / "proposal.md").write_text("## WBS Epic ID\n\nM1E10\n", encoding="utf-8")
        (change / "specs" / "cap").mkdir(parents=True)
        (change / "specs" / "cap" / "spec.md").write_text("# cap\n", encoding="utf-8")
        run_dir = root / ".lenses-local" / "epic-runs" / "epic-m1e10"
        run_dir.mkdir(parents=True)
        (run_dir / "workcell-request.json").write_text('{"schema":"forge.workcell_request.v1"}\n', encoding="utf-8")

        hub = build_epic_hub_payload(
            root,
            repo_hint="proj",
            wbs_rel="proj/WBS.md",
            epic_id="M1E10",
        )
        self.assertTrue(hub.get("ok"), hub)
        self.assertIn("dual_wiki", hub)
        self.assertIn("apply_run", hub)
        self.assertTrue(hub["apply_run"]["request_path"])


if __name__ == "__main__":
    unittest.main()
