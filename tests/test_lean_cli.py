import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from fjson.lean_cli import certificate, normalize, read_json

ROOT = Path(__file__).resolve().parents[1]
LEAN = os.environ.get("FJLEAN_TEST_LEAN") or shutil.which("lean")


class LeanCliTests(unittest.TestCase):
    def setUp(self):
        self.policy = {"readPaths": ["input/a.txt"], "createPaths": ["out.txt"],
                       "urls": ["https://example.org/data"],
                       "sqlite": {"queries": {"by_id": "SELECT 1"}},
                       "maxCalls": 2, "maxBytes": 100}

    def test_normalization_and_escaping(self):
        requests = [{"operation": "https_get", "url": "https://example.org/data?q=%22", "bytes": 2}]
        source = certificate(*normalize(self.policy, requests))
        self.assertIn("Char.ofNat", source)
        self.assertNotIn("https://", source)
        self.assertNotIn("sorry", source)
        self.assertNotIn("native_decide", source)

    def test_invalid_inputs(self):
        for plan in ([{"operation": "read_file", "path": "../secret", "bytes": 1}],
                     [{"operation": "read_file", "path": "input/a.txt", "bytes": True}],
                     [{"operation": "read_file", "path": "input/a.txt", "bytes": 1, "extra": 0}]):
            with self.assertRaises(ValueError):
                normalize(self.policy, plan)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "duplicate.json"
            p.write_text('{"a":1,"a":2}')
            with self.assertRaises(ValueError):
                read_json(p)

    @unittest.skipUnless(LEAN, "Lean 4 toolchain not installed")
    def test_kernel_accepts_and_rejects(self):
        with tempfile.TemporaryDirectory() as d:
            policy = Path(d) / "policy.json"
            plan = Path(d) / "plan.json"
            emit = Path(d) / "Certificate.lean"
            policy.write_text(json.dumps(self.policy))
            cases = [
                ([{"operation": "read_file", "path": "input/a.txt", "bytes": 100}], 0),
                ([{"operation": "sqlite_query", "query": "by_id", "bytes": 1}], 0),
                ([{"operation": "read_file", "path": "secret.txt", "bytes": 1}], 1),
                ([{"operation": "create_file", "path": "out.txt", "bytes": 101}], 1),
                ([{"operation": "create_file", "path": "out.txt", "bytes": 0}] * 3, 1),
            ]
            for requests, status in cases:
                plan.write_text(json.dumps(requests))
                result = subprocess.run([sys.executable, "-m", "fjson.lean_cli", "--lean", LEAN,
                                         "--policy", str(policy), "--plan", str(plan), "--emit", str(emit)],
                                        cwd=ROOT, capture_output=True, text=True, timeout=40)
                self.assertEqual(result.returncode, status, result.stdout + result.stderr)
                self.assertEqual(json.loads(result.stdout)["verified"], status == 0)
                self.assertIn("theorem verified", emit.read_text())

    def test_missing_lean_fails_closed(self):
        with tempfile.TemporaryDirectory() as d:
            policy, plan = Path(d) / "p.json", Path(d) / "r.json"
            policy.write_text(json.dumps(self.policy))
            plan.write_text("[]")
            result = subprocess.run([sys.executable, "-m", "fjson.lean_cli", "--lean",
                                     str(Path(d) / "missing"), "--policy", str(policy),
                                     "--plan", str(plan)], cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            self.assertFalse(json.loads(result.stdout)["verified"])


if __name__ == "__main__":
    unittest.main()
