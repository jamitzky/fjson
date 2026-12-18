import os
from pathlib import Path
import unittest

import nbformat
from nbclient import NotebookClient


class NotebookTest(unittest.TestCase):
    def test_example(self):
        path = Path(__file__).resolve().parents[1] / "examples/01-Quadratzahlen.ipynb"
        book = nbformat.read(path, as_version=4)
        nbformat.validate(book)
        if os.environ.get("FJSON_INPROCESS_TEST") == "1":
            from IPython.core.interactiveshell import InteractiveShell
            shell = InteractiveShell.instance()
            try:
                for cell in book.cells:
                    if cell.cell_type == "code":
                        shell.run_cell(cell.source).raise_error()
            finally:
                InteractiveShell.clear_instance()
        else:
            NotebookClient(book, kernel_name="python3", timeout=60).execute()

    @unittest.skipIf(os.environ.get("FJSON_INPROCESS_TEST") == "1",
                     "separate processes disabled, see test_kernel for inproc runs")
    def test_installed_kernels(self):
        for path in sorted((Path(__file__).resolve().parents[1] / "examples").glob("0[23]-*.ipynb")):
            with self.subTest(path=path):
                book = nbformat.read(path, as_version=4)
                NotebookClient(book, timeout=60).execute()
                self.assertEqual(book.cells[-1].outputs[0].data["text/plain"], "285")
