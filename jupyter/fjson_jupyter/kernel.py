"""Two Jupyter languages backed by the same FJSON session API."""
from collections import deque
from fnmatch import fnmatchcase
import json
import re
import sys

from ipykernel.kernelapp import IPKernelApp
from ipykernel.kernelbase import Kernel

from fjson.fjnice import operator_table
from fjson.interpreter import Closure, Native
from fjson.registry import lookup_doku
from .session import FjsonSession
from .inspector import MIME, snapshot

OPERATORS = operator_table(None)
SHORTCUTS = {r"\times": "×", r"\div": "÷", r"\in": "∈", r"\equiv": "≡",
             r"\ne": "≠", r"\land": "∧", r"\lor": "∨"}


def display(value):
    """Provide plain text everywhere, plus JSON for structured data."""
    if isinstance(value, Closure):
        return {"text/plain": "function(" + ", ".join(value.names) + ")"}
    if isinstance(value, Native):
        return {"text/plain": value.name}
    try:
        text = json.dumps(value, ensure_ascii=False, allow_nan=False)
    except (TypeError, ValueError):
        return {"text/plain": repr(value)}
    data = {"text/plain": text}
    if isinstance(value, (list, dict)):
        data["application/json"] = value
    return data


def completeness(code, nice):
    stack = []
    quoted = escaped = False
    pairs = {"[": "]", "{": "}", "(": ")"}
    for char in code:
        if escaped:
            escaped = False
        elif quoted and char == "\\":
            escaped = True
        elif char == '"':
            quoted = not quoted
        elif not quoted:
            if char in pairs:
                stack.append(pairs[char])
            elif char in "])}" and (not stack or stack.pop() != char):
                return {"status": "invalid"}
    if stack or quoted or (nice and code.rstrip().endswith(
            (":=", "->", "+", "-", "*", "/", "^", "|", *OPERATORS))):
        return {"status": "incomplete", "indent": "  " * len(stack)}
    return {"status": "complete"}


class FjsonKernel(Kernel):
    implementation = "fjson-jupyter"
    implementation_version = "0.4.0"
    banner = "FJSON • Core 0.3"
    language = "fjson"
    language_info = {"name": language, "mimetype": "application/json",
                     "file_extension": ".fjson", "codemirror_mode": "json"}

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self.runtime = FjsonSession()
        self.history = deque(maxlen=1000)

    @property
    def kernel_info(self):
        info = super().kernel_info
        info["supported_features"] = []
        return info

    @property
    def nice(self):
        return self.language == "fjnice"

    def evaluate(self, code):
        if self.nice:
            return self.runtime.execute_nice(code)
        return self.runtime.execute_json(code)

    async def do_execute(self, code, silent, store_history=True, user_expressions=None,
                         allow_stdin=False, **kwargs):
        count = self.execution_count
        if store_history and not silent and code.strip():
            self.history.append((1, count, code))
        try:
            if code.strip():
                result = display(self.evaluate(code))
                if not silent:
                    self.send_response(self.iopub_socket, "execute_result",
                                       dict(execution_count=count, data=result, metadata={}))
        except (Exception, KeyboardInterrupt) as exc:
            name = type(exc).__name__
            error = dict(ename=name, evalue=str(exc), traceback=[f"{name}: {exc}"])
            if not silent:
                self.send_response(self.iopub_socket, "error", error)
            return dict(status="error", execution_count=count, **error)
        expressions = {}
        for key, source in (user_expressions or {}).items():
            try:
                expressions[key] = dict(status="ok", data=display(self.evaluate(source)),
                                        metadata={})
            except Exception as exc:
                expressions[key] = dict(status="error", ename=type(exc).__name__,
                                        evalue=str(exc), traceback=[str(exc)])
        return dict(status="ok", execution_count=count, payload=[], user_expressions=expressions)

    async def do_complete(self, code, cursor_pos):
        before = code[:cursor_pos]
        token = re.search(r"\\[a-z]*$|@?[\w@]+$", before)
        prefix = token.group() if token else ""
        names = set(lookup_doku()) | set(self.runtime.interpreter.global_env.values)
        if self.nice and prefix.startswith("\\"):
            matches = [op for name, op in SHORTCUTS.items()
                       if name.startswith(prefix) and op in OPERATORS]
        else:
            if self.nice:
                names = {name[1:] for name in names} | set(OPERATORS)
            matches = sorted(name for name in names if name.startswith(prefix))
        return dict(status="ok", matches=matches, cursor_start=cursor_pos-len(prefix),
                    cursor_end=cursor_pos, metadata={})

    async def do_inspect(self, code, cursor_pos, detail_level=0, omit_sections=()):
        if code == "%fjvars":
            return dict(status="ok", found=True, metadata={},
                        data={MIME: snapshot(self.runtime), "text/plain": "FJSON Inspector"})
        before = code[:cursor_pos].rstrip()
        left = re.search(r"[@\w]+$|[×÷∈≡≠∧∨]$", before.removesuffix("("))
        right = re.match(r"[\w@]*", code[cursor_pos:]).group()
        name = (left.group() if left else "") + right
        if self.nice and name in OPERATORS:
            name = OPERATORS[name][0]
        key = "@" + name.lstrip("@")
        text = ""
        if key in lookup_doku() and key[1:] not in self.runtime.variables():
            info = lookup_doku(key)
            text = f"{key} — {info['desc']}\n" + json.dumps(info.get("example"), ensure_ascii=False)
        elif key in self.runtime.interpreter.global_env.values:
            value = self.runtime.interpreter.global_env.values[key]
            text = f"{key}: {display(value)['text/plain'][:500]}"
        return dict(status="ok", found=bool(text), data={"text/plain": text} if text else {},
                    metadata={})

    async def do_is_complete(self, code):
        return completeness(code, self.nice)

    async def do_history(self, hist_access_type, output, raw, session=None, start=None,
                         stop=None, n=None, pattern=None, unique=False):
        rows = list(self.history)
        if hist_access_type == "range":
            rows = [r for r in rows if session in (None, 0, 1)
                    and (start is None or r[1] >= start) and (stop is None or r[1] < stop)]
        if hist_access_type == "search":
            rows = [r for r in rows if fnmatchcase(r[2], pattern or "*")]
            if unique:
                latest = {r[2]: r[1] for r in rows}
                rows = [r for r in rows if latest[r[2]] == r[1]]
        if n is not None:
            rows = rows[-n:] if n > 0 else []
        if output:
            rows = [(s, i, (src, None)) for s, i, src in rows]
        return dict(status="ok", history=rows)


class FjniceKernel(FjsonKernel):
    banner = "FJ@nice • FJSON Core 0.3"
    language = "fjnice"
    language_info = {"name": language, "mimetype": "text/x-fjnice", "file_extension": ".fjn"}


if __name__ == "__main__":
    kernels = {"fjnice": FjniceKernel, "fjson": FjsonKernel}
    IPKernelApp.launch_instance(kernel_class=kernels[sys.argv.pop(1)])
