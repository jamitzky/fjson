import json
import subprocess
import sys
import unittest
from pathlib import Path

from fjson.validation import validate_program, validate_source, validate_data

CASES = json.loads(Path(__file__).with_name("validation_cases.json").read_text())


class ValidationTests(unittest.TestCase):
    def test_shared(self):
        for kind, fn in (("programs", validate_program), ("data", validate_data)):
            for case in CASES[kind]:
                with self.subTest(case=case):
                    result = fn(case["value"], case["schema"]) if kind == "data" else fn(case["value"])
                    self.assertEqual(result["status"], case["status"])
                    self.assertEqual([d["code"] for d in result["diagnostics"]], case["codes"])

    def test_parser_and_limits(self):
        self.assertEqual(validate_source('{"x":1,"x":2}')["status"], "invalid")
        self.assertEqual(validate_source('1e999')["status"], "invalid")
        self.assertEqual(validate_program(["@quote", float("nan")])["status"], "invalid")
        x = []; x.append(x)
        self.assertEqual(validate_program(x)["status"], "invalid")
        self.assertEqual(validate_data(1, {"$ref": "#"})["status"], "invalid")
        self.assertEqual(validate_data({"a/b~": 1}, {"properties": {"a/b~": {"type": "string"}}})
                         ["diagnostics"][0]["instancePath"], "/a~1b~0")

    def test_cli(self):
        cmd = [sys.executable, "-m", "fjson", "examples/inc.json", "--check"]
        result = subprocess.run(cmd, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["status"], "valid")


if __name__ == "__main__":
    unittest.main()
