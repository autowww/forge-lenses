"""Tests for allowlisted external OAuth return_to handling."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy" / "user-gateway"))
import gateway_external_auth as gea


class GatewayExternalAuthTests(unittest.TestCase):
    def test_allowed_origin_url(self) -> None:
        packed = gea.resolve_external_return_to("https://webui.forgedc.net/")
        self.assertIsNotNone(packed)
        self.assertEqual(gea.unpack_external_return(packed or ""), "https://webui.forgedc.net")

    def test_rejects_unknown_host(self) -> None:
        self.assertIsNone(gea.resolve_external_return_to("https://evil.example/"))

    def test_rejects_path_only(self) -> None:
        self.assertIsNone(gea.resolve_external_return_to("/studio/"))

    def test_mlx_origin_is_allowed(self) -> None:
        packed = gea.resolve_external_return_to("https://mlx.forgedc.net/")
        self.assertEqual(gea.unpack_external_return(packed or ""), "https://mlx.forgedc.net")

    def test_granite_origin_is_allowed(self) -> None:
        packed = gea.resolve_external_return_to("https://granite.forgedc.net/")
        self.assertEqual(gea.unpack_external_return(packed or ""), "https://granite.forgedc.net")

    def test_mercury_origin_is_allowed(self) -> None:
        packed = gea.resolve_external_return_to("https://mercury.forgedc.net/")
        self.assertEqual(gea.unpack_external_return(packed or ""), "https://mercury.forgedc.net")

    def test_finish_url(self) -> None:
        url = gea.external_finish_url("https://mlflow.forgedc.net", "abc-def")
        self.assertEqual(url, "https://mlflow.forgedc.net/_forge_auth/finish?ticket=abc-def")


if __name__ == "__main__":
    unittest.main()