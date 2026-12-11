"""Portable Handbook examples, shared with the JavaScript runner."""
import json
from pathlib import Path
import unittest
from fjson import Interpreter, FjsonError, ModuleLoader
from fjson.fjnice import translate

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "handbook/examples/portable.json").read_text(encoding="utf-8"))

class HandbookExamples(unittest.TestCase):
    def test_examples(self):
        for case in CASES:
            with self.subTest(id=case["id"]):
                ast = translate(case["nice"])
                self.assertEqual(ast, case["ast"])
                for source in (ast, case["ast"]):
                    vm = Interpreter()
                    if case.get('modules'):
                        source_text = (ROOT / 'modules/j.fjsonl').read_text(encoding='utf-8')
                        loader = ModuleLoader(vm, {'j': source_text, **case.get('moduleSources', {})})
                        for name in case['modules']:
                            loader.load(json.dumps(['@import', name]))
                    if "error" in case:
                        with self.assertRaises(FjsonError) as err:
                            vm.eval(source)
                        self.assertEqual(type(err.exception).__name__, case["error"])
                    else:
                        self.assertEqual(vm.eval(source), case["expected"])
