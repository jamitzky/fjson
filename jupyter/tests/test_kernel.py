"""Exercise ipykernel request handlers and signed Jupyter messages over inproc."""
import logging
from pathlib import Path
import unittest

from jupyter_client.session import Session
import nbformat
import zmq

from fjson_jupyter.kernel import FjsonKernel, FjniceKernel


class KernelTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        ctx = zmq.Context()
        self.addCleanup(ctx.term)
        self.tx = ctx.socket(zmq.PAIR)
        self.rx = ctx.socket(zmq.PAIR)
        self.addCleanup(self.tx.close, 0)
        self.addCleanup(self.rx.close, 0)
        self.tx.bind("inproc://jupyter-test")
        self.rx.connect("inproc://jupyter-test")
        self.session = Session()
        self.kernel = self.make_kernel(FjniceKernel)

    def make_kernel(self, cls):
        return cls(session=self.session, iopub_socket=self.tx, log=logging.getLogger(__name__))

    async def request(self, kind, **content):
        msg = self.session.msg(kind + "_request", content)
        self.kernel.set_parent([], msg)
        await getattr(self.kernel, kind + "_request")(self.tx, [], msg)
        messages = {}
        while self.rx.poll(1000):
            _, reply = self.session.recv(self.rx)
            self.assertEqual(reply["parent_header"]["msg_id"], msg["msg_id"])
            messages[reply["msg_type"]] = reply["content"]
            if reply["msg_type"] == kind + "_reply":
                return messages
        self.fail(f"Missing reply to {kind}")

    async def test_native_notebooks(self):
        for label, cls in [("02-FJnice", FjniceKernel), ("03-FJSON", FjsonKernel)]:
            self.kernel = self.make_kernel(cls)
            path = Path(__file__).resolve().parents[1] / "examples" / (label + ".ipynb")
            book = nbformat.read(path, as_version=4)
            nbformat.validate(book)
            self.assertEqual(book.metadata.kernelspec.name, self.kernel.language)
            for cell in book.cells:
                if cell.cell_type == "code":
                    messages = await self.request("execute", code=cell.source, silent=False)
                    self.assertEqual(messages["execute_reply"]["status"], "ok", messages)
            self.assertEqual(messages["execute_result"]["data"]["text/plain"], "285")
            self.assertEqual(messages["execute_reply"]["execution_count"], 4)

    async def test_editor(self):
        await self.request("execute", code="square := x -> x × x", silent=True)
        for prefix, expected in [("sq", "square"), ("ma", "map"), (r"\tim", "×")]:
            result = await self.request("complete", code=prefix, cursor_pos=len(prefix))
            self.assertIn(expected, result["complete_reply"]["matches"])
        for name in ("map(", "square", "×"):
            result = await self.request("inspect", code=name, cursor_pos=len(name))
            self.assertTrue(result["inspect_reply"]["found"])
        for code, expected in [('map(', 'incomplete'), ('x :=', 'incomplete'),
                               ('"["', 'complete'), ('[)', 'invalid')]:
            result = await self.request("is_complete", code=code)
            self.assertEqual(result["is_complete_reply"]["status"], expected)
        self.kernel = self.make_kernel(FjsonKernel)
        result = await self.request("complete", code='["@ma', cursor_pos=5)
        self.assertIn("@map", result["complete_reply"]["matches"])

    async def test_history_errors_and_output(self):
        msg = await self.request("execute", code="n := 2", silent=True)
        self.assertEqual(list(msg), ["execute_reply"])
        bad = await self.request("execute", code="2 +", silent=False, stop_on_error=False)
        self.assertEqual(bad["error"]["ename"], "ParseError")
        msg = await self.request("execute", code="range(n)", silent=False,
                                 user_expressions={"a": "n × 3"})
        self.assertEqual(msg["execute_result"]["data"]["application/json"], [0, 1])
        self.assertEqual(msg["execute_reply"]["user_expressions"]["a"]["data"]["text/plain"], "6")
        result = await self.request("history", hist_access_type="tail", raw=True, output=False, n=5)
        self.assertEqual([r[2] for r in result["history_reply"]["history"]], ["2 +", "range(n)"])

    async def test_inspector_is_read_only(self):
        from fjson_jupyter.inspector import MIME
        for cls, src in [(FjniceKernel, "x := 6 × 7"), (FjsonKernel, '{"@x": 42}')]:
            self.kernel = self.make_kernel(cls)
            await self.request("execute", code=src, silent=False)
            for _ in range(2):
                reply = await self.request("inspect", code="%fjvars", cursor_pos=7)
                self.assertEqual(list(reply), ["inspect_reply"])
                snap = reply["inspect_reply"]["data"][MIME]
                self.assertEqual(snap["bindings"][0]["value"], 42)
                self.assertEqual(snap["last"]["result"], 42)
                self.assertGreater(snap["last"]["steps"], 0)
            self.assertEqual(self.kernel.execution_count, 1)
            self.assertEqual(len(self.kernel.history), 1)
