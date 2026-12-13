import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from uaaeos.core import Problem, inspect_root
from uaaeos.policy import authorize, contained, redact, state_root


class DiscoveryPolicyTests(unittest.TestCase):
    def test_cli_inspection_leaves_unknown_project_intact(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "package.json").write_text('{"scripts":{"check":"unused"}}')
            original = {p.name: p.read_bytes() for p in root.iterdir()}
            run = subprocess.run(
                [sys.executable, "-B", "-m", "uaaeos", "inspect", "--root", directory, "--json"],
                check=True, capture_output=True, text=True,
            )
            data = json.loads(run.stdout)["data"]
            self.assertEqual(data["observed_package_scripts"], ["check"])
            self.assertIsNone(data["git_root"])
            self.assertIsNone(data["host_policy"])
            self.assertEqual(original, {p.name: p.read_bytes() for p in root.iterdir()})

    def test_policy_denies_wrong_account_and_expired_grant(self):
        action = dict(operation="publish", project_id="a", account="one", target="worker", egress=[])
        grant = dict(action, source="fixture", expires_at="2099-01-01T00:00:00+00:00")
        self.assertTrue(authorize(action, grant, True))
        self.assertFalse(authorize(dict(action, account="two"), grant, True))
        self.assertFalse(authorize(action, grant, False))
        self.assertFalse(authorize(action, dict(grant, expires_at="2000-01-01T00:00:00+00:00"), True))

    def test_escape_and_secret_canaries(self):
        with TemporaryDirectory() as directory:
            with self.assertRaises(Problem):
                contained(directory, "../outside")
            with self.assertRaises(Problem):
                state_root(Path(directory) / "OneDrive" / "state")
        result = redact({"api_key": "SENSITIVE", "log": "Bearer SENSITIVE and CANARY"}, ["CANARY"])
        self.assertNotIn("SENSITIVE", repr(result))
        self.assertNotIn("CANARY", repr(result))
