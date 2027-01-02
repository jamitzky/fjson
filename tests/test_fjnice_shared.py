"""Same source, AST and expected value fixtures as the JavaScript frontend."""
import json
from pathlib import Path
import unittest

from fjson import Interpreter, FjsonError, ResourceLimitError
from fjson.fjnice import translate, ParseError
from fjson.registry import lookup_doku

ROOT = Path(__file__).resolve().parents[1]
CASES = json.loads((ROOT / "tests/fjnice_shared.json").read_text(encoding="utf-8"))
REGISTRY = json.loads((ROOT / "fjson/function_registry.json").read_text(encoding="utf-8"))

class SharedFjniceTests(unittest.TestCase):
    def test_with_sugar(self):
        self.assertEqual(
            translate("sum(r^2<1) .with. {x:=random(), y:=random(), r:=x^2+y^2}"),
            translate("let({x:=random(), y:=random(), r:=x^2+y^2}, sum(r^2<1))"),
        )

    def test_recursive_object_and_with_alias(self):
        self.assertEqual(translate("x+y ~ {x := 3, y := 4}"),
                         translate("x+y .with. {x := 3, y := 4}"))
        self.assertEqual(translate("() => {f := x -> g(x), g := x -> x+1}"),
                         translate('() -> letrec({f := x -> g(x), g := x -> x+1}, {"f": f, "g": g})'))

    def test_cases(self):
        for case in CASES:
            with self.subTest(source=case["source"]):
                if case.get("parse_error"):
                    with self.assertRaises(ParseError):
                        translate(case["source"], case.get("operators"))
                    continue
                ast = translate(case["source"], case.get("operators"))
                if "ast" in case:
                    self.assertEqual(ast, case["ast"])
                vm = Interpreter()
                if "error" in case:
                    with self.assertRaises(FjsonError) as err:
                        vm.eval(ast)
                    self.assertEqual(type(err.exception).__name__, case["error"])
                else:
                    self.assertEqual(vm.eval(ast), case["expected"])

    def test_registry(self):
        vm = Interpreter()
        self.assertEqual(vm.eval(["@doku"]), sorted(REGISTRY))
        for name, metadata in REGISTRY.items():
            self.assertEqual(lookup_doku(name), metadata)
            self.assertEqual(vm.eval(["@doku", ["@quote", name]]), metadata)
            if metadata["kind"] == "function":
                native = vm.global_env.values[name]
                arity = list(native.arity) if isinstance(native.arity, tuple) else native.arity
                self.assertEqual(arity, metadata["arity"], name)
        self.assertEqual(set(vm.global_env.values), {n for n,d in REGISTRY.items() if d["kind"] == "function"})
        self.assertIn("@map", lookup_doku("suche", "liste"))
        copy = lookup_doku("map")
        copy["name"] = "corrupted"
        self.assertEqual(lookup_doku("map")["name"], "@map")

    def test_budget(self):
        with self.assertRaises(ResourceLimitError):
            Interpreter(max_steps=20).eval(["@sum", *range(30)])

if __name__ == "__main__":
    unittest.main()
