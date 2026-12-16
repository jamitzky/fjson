"""R01: independent Python evaluation of the same AST fixtures as JS compiler."""
import json
from pathlib import Path
import unittest
from fjson import Interpreter

CASES = json.loads(Path(__file__).with_name("fjr_r01.json").read_text(encoding="utf-8"))

class FjrR01Tests(unittest.TestCase):
    def test_portable_compiler_ast_contract(self):
        for case in CASES:
            with self.subTest(source=case["source"]):
                self.assertEqual(Interpreter().eval(case["ast"]), case["expected"])
