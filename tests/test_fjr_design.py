"""R00: hand-written Core AST design fixtures, not fjR compiler output."""
import json
from pathlib import Path
import unittest
from fjson import Interpreter

CASES = json.loads(Path(__file__).with_name("fjr_design.json").read_text(encoding="utf-8"))

class FjrDesignTests(unittest.TestCase):
    def test_core_ast_sketches(self):
        for case in CASES:
            with self.subTest(source=case["source"]):
                self.assertEqual(Interpreter().eval(case["ast"]), case["expected"])
