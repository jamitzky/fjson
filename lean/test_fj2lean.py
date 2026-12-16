import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from fj2lean import export, translate, InputError, load_source

class ImportTests(unittest.TestCase):
    def test_arithmetic(self):
        value = ["@plus", 3, ["@times", 4, 5]]
        self.assertEqual(translate(value)[2], 23)
        self.assertIn("= (23 : Int) := by rfl", export(value))

    def test_bool(self):
        self.assertIn("Expr .bool", export(True))
        self.assertEqual(translate(False)[2], False)

    def test_reject(self):
        for value in (["@plus", True, 1], ["@times", 1], ["@unknown", 1, 2],
                      ["@plus", 1.5, 2], {"a": 1}, "@secret"):
            with self.subTest(value=value), self.assertRaises(InputError):
                translate(value)

    def test_limits(self):
        value = 0
        for _ in range(66):
            value = ["@plus", 1, value]
        with self.assertRaises(InputError):
            translate(value)
        with self.assertRaises(InputError):
            translate(["@times", 2**3000, 2**3000])

    def test_json_and_cli(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "input.json"
            for bad in ('{"x":1,"x":2}', 'NaN', '1.0', '1' * 101):
                path.write_text(bad)
                with self.assertRaises(InputError):
                    load_source(path)
            path.write_text(json.dumps(["@plus", -2, 5]))
            cli = Path(__file__).with_name("fj2lean.py")
            result = subprocess.run([sys.executable, str(cli), "check", str(path)],
                                    capture_output=True, text=True, check=True)
            self.assertFalse(json.loads(result.stdout)["proof_checked"])
            path.write_text('["@plus",true,1]')
            result = subprocess.run([sys.executable, str(cli), "export", str(path)],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")

if __name__ == "__main__":
    unittest.main()
