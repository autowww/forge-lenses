"""Wiki.js sidecar health tests."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from lenses.wikijs.sidecar import sidecar_health, wikijs_enabled


class WikijsSidecarTests(unittest.TestCase):
    def test_disabled_by_default(self) -> None:
        with patch.dict("os.environ", {}, clear=True):
            self.assertFalse(wikijs_enabled())
            health = sidecar_health()
            self.assertFalse(health.get("enabled"))

    @patch.dict("os.environ", {"LENSES_EXPERIMENTAL_WIKIJS": "1"})
    @patch("lenses.wikijs.sidecar.urllib.request.urlopen", side_effect=OSError("connection refused"))
    def test_enabled_sidecar_down(self, _urlopen: object) -> None:
        health = sidecar_health()
        self.assertTrue(health.get("enabled"))
        self.assertFalse(health.get("sidecar_up"))
        self.assertEqual(health.get("error"), "sidecar_down")


if __name__ == "__main__":
    unittest.main()
