"""Tests for epic apply workcell request builder."""

from __future__ import annotations

import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from lenses.epic_apply.request_builder import build_workcell_request
from lenses.epic_apply.runner import epic_run_dir, run_epic_apply


class EpicApplyTests(unittest.TestCase):
    def test_build_request_schema(self) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        change = root / "proj" / "openspec" / "changes" / "epic-m1e10"
        change.mkdir(parents=True)
        req = build_workcell_request(
            workspace_root=root,
            epic_id="M1E10",
            change_slug="epic-m1e10",
            openspec_dir=change,
            repo_hint="proj",
            spec_excerpt="# spec",
            wbs_rel="proj/WBS.md",
        )
        self.assertEqual(req["schema"], "forge.workcell_request.v1")
        self.assertEqual(req["mode"], "approval_gated")
        self.assertEqual(req["launch_pack"]["epic_id"], "M1E10")

    def test_run_without_workcells_writes_json(self) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        change = root / "proj" / "openspec" / "changes" / "epic-m1e10"
        change.mkdir(parents=True)
        out = run_epic_apply(
            root,
            repo_hint="proj",
            wbs_rel="proj/WBS.md",
            epic_id="M1E10",
            change_slug="epic-m1e10",
            openspec_dir=change,
            spec_excerpt="shall",
            invoke_workcell=False,
        )
        self.assertTrue(out.get("ok"), out)
        req_path = Path(str(out.get("request_path")))
        self.assertTrue(req_path.is_file())
        doc = json.loads(req_path.read_text(encoding="utf-8"))
        self.assertEqual(doc["schema"], "forge.workcell_request.v1")
        self.assertEqual(epic_run_dir(root, "epic-m1e10"), req_path.parent)


if __name__ == "__main__":
    unittest.main()
