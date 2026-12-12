import unittest

from IPython.core.error import UsageError
from IPython.core.interactiveshell import InteractiveShell

from fjson_jupyter import FjsonSession, load_ipython_extension


class MagicsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ip = InteractiveShell.instance()
        load_ipython_extension(cls.ip)

    @classmethod
    def tearDownClass(cls):
        InteractiveShell.clear_instance()

    def setUp(self):
        self.line = self.ip.run_line_magic
        self.cell = self.ip.run_cell_magic
        self.line("fjreset", "")

    def test_shared_session(self):
        self.cell("fjnice", "", "sq := x -> x*x")
        self.assertEqual(self.cell("fjson", "", '["@sq", 7]'), 49)
        self.assertIn("sq", self.line("fjvars", ""))
        self.assertNotIn("sq", FjsonSession().variables())
        self.line("fjreset", "")
        self.assertRaises(UsageError, self.line, "fjnice", "sq(7)")

    def test_literal_data(self):
        data = {"@x": ["@sum", "!X", 3]}
        self.ip.user_ns["raw"] = data
        self.cell("fjson", "-i raw -o saved", '"@raw"')
        self.assertEqual(self.ip.user_ns["saved"], data)
        data["@x"].clear()
        self.ip.user_ns["saved"]["@x"].clear()
        self.line("fjexport", "raw")
        self.assertEqual(self.ip.user_ns["raw"]["@x"], ["@sum", "!X", 3])

    def test_options(self):
        self.ip.user_ns.update(a=3, b=4)
        self.cell("fjnice", "-i a -i b -o c", "a*a+b*b")
        self.assertEqual(self.ip.user_ns["c"], 25)
        self.line("fjimport", "c")
        self.assertEqual(self.line("fjnice", "c+1"), 26)
        self.assertEqual(self.line("fjson", '{"a": 3}'), {"a": 3})

    def test_invalid_inputs(self):
        for value in (float("nan"), {1: "x"}, object()):
            self.ip.user_ns["bad"] = value
            self.assertRaises(UsageError, self.line, "fjimport", "bad")
        self.assertRaises(UsageError, self.line, "fjimport", "absent_var")
        self.assertRaises(UsageError, self.line, "fjimport", "sum")
        self.assertRaises(UsageError, self.cell, "fjson", "", '{"x":1,"x":2}')
        self.assertRaises(UsageError, self.cell, "fjnice", "", "2 +")
        self.ip.user_ns["keep"] = 42
        self.assertRaises(UsageError, self.cell, "fjnice", "-o keep", "x -> x")
        self.assertEqual(self.ip.user_ns["keep"], 42)

    def test_compile_and_help(self):
        self.assertEqual(self.cell("fjcompile", "", "n := 2"), {"@n": 2})
        self.assertNotIn("n", self.line("fjvars", ""))
        self.assertEqual(self.line("fjhelp", "map")["name"], "@map")

    def test_inspector_only_reports_the_fjson_session(self):
        from fjson_jupyter.inspector import MIME
        self.ip.user_ns["private_python_name"] = "secret"
        self.cell("fjnice", "", "x := 6 × 7")
        data = self.ip.object_inspect_mime("fjvars")[MIME]
        self.assertEqual(data["last"]["result"], 42)
        self.assertEqual([r["name"] for r in data["bindings"]], ["x"])
        self.assertNotIn(MIME, self.ip.object_inspect_mime("len"))
        self.line("fjreset", "")
        self.assertIsNone(self.ip.object_inspect_mime("fjvars")[MIME]["last"])
