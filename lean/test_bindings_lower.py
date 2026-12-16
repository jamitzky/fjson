import unittest
from bindings_lower import lower, export_bound
from fj2lean import InputError

class BindingTests(unittest.TestCase):
    def test_capture(self):
        p = ["@let", {"@x": 7, "@f": ["@function", ["@y"], ["@plus", "@x", "@y"]]},
             ["@let", {"@x": 99}, ["@apply", "@f", [3]]]]
        ty, code = lower(p)
        self.assertEqual(ty, "int")
        self.assertIn(".there", code)
        self.assertEqual(export_bound(p), export_bound(p))

    def test_order_and_shadowing(self):
        self.assertEqual(lower(["@let", {"@x": 2, "@y": ["@plus", "@x", 3]}, "@y"])[0], "int")
        with self.assertRaises(InputError):
            lower(["@let", {"@x": "@y", "@y": 2}, "@x"])

    def test_quote(self):
        self.assertEqual(lower(["@quote", ["@plus", 1, 2]])[0], "json")

    def test_reject(self):
        for p in (["@let", {"@plus": 2}, 1],
                  ["@function", ["@x", "@y"], 1],
                  ["@apply", ["@function", ["@x"], "@x"], [True]],
                  ["@apply", ["@function", ["@x"], "@x"], ["@unknown"]]):
            with self.subTest(p=p), self.assertRaises(InputError):
                lower(p)

if __name__ == "__main__":
    unittest.main()
