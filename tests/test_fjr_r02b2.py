"""Execute portable fjR R02b2 compiler fixtures in the Python runtime."""
import json
from pathlib import Path
import unittest
from fjson import Interpreter

CASES = json.loads(Path(__file__).with_name("fjr_r02b2_ast.json").read_text(encoding="utf-8"))

class FjrR02b2Tests(unittest.TestCase):
    def test_ast_parity(self):
        for case in CASES:
            with self.subTest(source=case["source"]):
                self.assertEqual(Interpreter(max_steps=200000).eval(case["ast"]), case["expected"])
