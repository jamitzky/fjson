import json
import unittest

from fjson_jupyter.inspector import preview, snapshot
from fjson_jupyter import FjsonSession


class InspectorTests(unittest.TestCase):
    def test_preview_limits_and_no_closure_environment(self):
        session = FjsonSession()
        session.execute_nice("sq := t -> t × t")
        session.execute_nice("xs := range(1000)")
        snap = snapshot(session)
        rows = {r["name"]: r["value"] for r in snap["bindings"]}
        self.assertEqual(rows["sq"]["parameters"], ["@t"])
        self.assertEqual(rows["sq"]["body"], ["@times", "@t", "@t"])
        self.assertNotIn("environment", rows["sq"])
        self.assertLess(len(rows["xs"]), 60)
        self.assertLess(len(json.dumps(snap)), 3000)
        self.assertEqual(len(session.export_data("xs")), 1000)
        self.assertEqual(snapshot(session), snap)
        self.assertEqual(session.execute_nice("sq(4)"), 16)

    def test_errors_and_reset(self):
        session = FjsonSession()
        session.execute_json('{"@n": 7}')
        self.assertGreater(session.last["steps"], 0)
        with self.assertRaises(ValueError):
            session.execute_json("[")
        self.assertEqual(session.last["steps"], 0)
        self.assertIn("error", session.last)
        self.assertNotIn("result", session.last)
        self.assertEqual(snapshot(session)["total"], 1)
        session.reset()
        self.assertIsNone(snapshot(session)["last"])
        self.assertEqual(snapshot(session)["bindings"], [])

    def test_depth_and_non_json_values(self):
        cyclic = []
        cyclic.append(cyclic)
        self.assertIn("…", str(preview(cyclic)))
        self.assertLess(len(preview("x"*10000)), 260)
        json.dumps(preview([float("inf"), object()]), allow_nan=False)
