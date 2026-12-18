"""One persistent FJ@ environment, independent of the notebook frontend."""
import keyword
import math
import sys
from time import perf_counter

from fjson import Interpreter
from fjson.fjnice import translate
from .inspector import preview


def check_name(name):
    if not name.isidentifier() or keyword.iskeyword(name):
        raise ValueError(f"Expected a Python variable name, got {name!r}")
    return name


def data_copy(value):
    """Only transport plain JSON values. Never call arbitrary conversion hooks."""
    if value is None or type(value) in (str, bool, int):
        return value
    if type(value) is float and math.isfinite(value):
        return value
    if type(value) in (list, tuple):
        return [data_copy(v) for v in value]
    if type(value) is dict and all(type(k) is str for k in value):
        return {k: data_copy(v) for k, v in value.items()}
    numpy = sys.modules.get("numpy")
    if numpy and type(value) is numpy.ndarray and value.dtype.kind in "biufU":
        return data_copy(value.tolist())
    raise ValueError(f"Expected finite JSON data, got {type(value).__name__}")


class FjsonSession:
    def __init__(self):
        self.reset()

    def reset(self):
        self.last = None
        self.interpreter = Interpreter()
        self._builtins = dict(self.interpreter.global_env.values)

    def execute_nice(self, source):
        return self._execute(source, True)

    def execute_json(self, source):
        return self._execute(source, False)

    def _execute(self, source, nice):
        start = perf_counter()
        self.interpreter.steps = 0
        self.last = {"language": "FJ@nice" if nice else "FJSON"}
        try:
            result = self.interpreter(translate(source)) if nice else self.interpreter.run(source)
        except (Exception, KeyboardInterrupt) as exc:
            self.last["error"] = f"{type(exc).__name__}: {exc}"[:512]
            raise
        finally:
            self.last.update(ms=round((perf_counter() - start) * 1000, 4),
                             steps=self.interpreter.steps)
        self.last["result"] = preview(result)
        return result

    def import_data(self, values):
        declarations = {}
        for name, value in values.items():
            key = "@" + check_name(name)
            if key in self._builtins:
                raise ValueError(f"Cannot import over built-in {key}")
            declarations[key] = ["@quote", data_copy(value)]
        if declarations:
            self.interpreter(declarations)

    def export_data(self, name):
        return data_copy(self.interpreter("@" + check_name(name)))

    def variables(self):
        return {k[1:]: type(v).__name__
                for k, v in self.interpreter.global_env.values.items()
                if k not in self._builtins or self._builtins[k] is not v}
