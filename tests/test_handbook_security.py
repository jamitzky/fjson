"""Handbook host-policy examples. No actual external effects."""
import json
from pathlib import Path
import unittest
from fjson import CapabilityPolicy, Effect, Interpreter, FjsonError

ROOT = Path(__file__).resolve().parents[1]
def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))

class HandbookSecurity(unittest.TestCase):
    def test_examples(self):
        cases = read("handbook/examples/security.json")
        index = read("handbook/contents.json")
        chapters = {c["number"]: c for p in index["parts"] for c in p["chapters"]}
        seen = set()
        compact = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
        for case in cases:
            with self.subTest(id=case["id"]):
                self.assertNotIn(case["id"], seen)
                seen.add(case["id"])
                chapter = chapters[case["chapter"]]
                self.assertIn(case["id"], chapter["securityExamples"])
                md = (ROOT / "handbook" / chapter["path"]).read_text(encoding="utf-8")
                section = md.split("### Sicherheitsbeispiel " + case["id"] + "\n")[1].split("\n##")[0]
                self.assertIn("```json\n" + compact(case["source"]) + "\n```", section)
                self.assertIn("Erlaubte Effekte: `" + compact(case["effects"]) + "`", section)
                self.assertIn("Grants: `" + compact(case["grants"]) + "`", section)
                self.assertIn("Erwartete Adapteraufrufe: `" + compact(case["calls"]) + "`", section)
                if "maxSteps" in case:
                    self.assertIn("Schrittbudget: " + str(case["maxSteps"]) + ".", section)
                calls = []
                vm = Interpreter(**({"max_steps": case["maxSteps"]} if "maxSteps" in case else {}))
                vm.register_native("@fetch", 1, lambda x: calls.append(x) or x,
                                   operation_id="demo.fetch",
                                   effects=frozenset({Effect.READ, Effect.NETWORK}))
                vm.policy = CapabilityPolicy(frozenset(Effect[e] for e in case["effects"]),
                                             frozenset(case["grants"]))
                if "error" in case:
                    self.assertIn("Erwarteter Fehlertyp: `" + case["error"] + "`", section)
                    with self.assertRaises(FjsonError) as err:
                        vm.eval(case["source"])
                    self.assertEqual(type(err.exception).__name__, case["error"])
                else:
                    self.assertIn("Erwartetes Ergebnis: `" + compact(case["expected"]) + "`", section)
                    self.assertEqual(vm.eval(case["source"]), case["expected"])
                self.assertEqual(calls, case["calls"])
        self.assertEqual(seen, {i for c in chapters.values() for i in c.get("securityExamples", [])})
