"""Cross-runtime checks for the supported lexical examples."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from fjson import Interpreter

CASES = [
    (["@let", {"@x": 7, "@f": ["@function", ["@y"], ["@plus", "@x", "@y"]]},
      ["@let", {"@x": 99}, ["@apply", "@f", [3]]]], 10),
    (["@let", {"@x": 2, "@y": ["@plus", "@x", 3]}, ["@times", "@x", "@y"]], 10),
    (["@let", {"@inc": ["@function", ["@x"], ["@plus", "@x", 1]]}, ["@inc", 41]], 42),
]

class RuntimeParity(unittest.TestCase):
    def test_examples(self):
        script = """
import { Interpreter } from './js/fjson.mjs';
import { readFileSync } from 'node:fs';
const source = readFileSync(0, 'utf8');
console.log(JSON.stringify(new Interpreter().run(source)));
"""
        for program, expected in CASES:
            with self.subTest(program=program):
                self.assertEqual(Interpreter()(program), expected)
                result = subprocess.run(
                    ["node", "--input-type=module", "-e", script],
                    input=json.dumps(program), capture_output=True, text=True,
                    cwd=ROOT, check=True, timeout=15)
                self.assertEqual(json.loads(result.stdout), expected)

if __name__ == "__main__":
    unittest.main()
