"""Propose DEV adapter tests (no live Fleet)."""

from __future__ import annotations

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from lenses.epic_propose_dev import propose_dev_for_epic


class ProposeDevTests(unittest.TestCase):
    @patch("lenses.epic_propose_dev.experimental_deploy_orchestration_enabled", return_value=False)
    def test_feature_disabled_409(self, _flag: object) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        out = propose_dev_for_epic(
            Path(tmp.name),
            repo_hint="proj",
            epic_id="M1E12",
            confirm_human_approval=True,
        )
        self.assertFalse(out.get("ok"))
        self.assertEqual(out.get("error"), "feature_disabled")

    @patch("lenses.epic_propose_dev.experimental_deploy_orchestration_enabled", return_value=True)
    def test_requires_confirm(self, _flag: object) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        out = propose_dev_for_epic(
            Path(tmp.name),
            repo_hint="proj",
            epic_id="M1E12",
            confirm_human_approval=False,
        )
        self.assertFalse(out.get("ok"))
        self.assertEqual(out.get("error"), "confirm_human_approval_required")


if __name__ == "__main__":
    unittest.main()
