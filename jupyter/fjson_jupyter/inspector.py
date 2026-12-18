"""Small JSON previews for inspect_reply, without evaluating user code."""
from itertools import islice
import math
from types import MethodType

from fjson.interpreter import Closure, Native

MIME = "application/vnd.fjson.inspector+json"


def preview(value, limit=256):
    """Bound depth, breadth, node count and string lengths, including closures."""
    remaining = limit

    def visit(obj, depth=0):
        nonlocal remaining
        remaining -= 1
        if depth > 7 or remaining < 0:
            return "…"
        if obj is None or type(obj) is bool:
            return obj
        if type(obj) is int:
            return obj if abs(obj) < 2**53 else "<large integer>"
        if type(obj) is float:
            return obj if math.isfinite(obj) else str(obj)
        if type(obj) is str:
            return obj if len(obj) <= 256 else obj[:256] + "…"
        if isinstance(obj, Closure):
            obj = {"parameters": obj.names, "body": obj.body, "defaults": obj.defaults}
        if isinstance(obj, Native):
            return obj.name[:128]
        if type(obj) in (list, tuple):
            result = []
            for item in islice(obj, 48):
                if remaining <= 0:
                    break
                result.append(visit(item, depth + 1))
            if len(result) < len(obj):
                result.append(f"… {len(obj)-len(result)} more")
            return result
        if type(obj) is dict:
            result = {}
            for key, item in islice(obj.items(), 48):
                if remaining <= 0:
                    break
                result[str(key)[:128]] = visit(item, depth + 1)
            if len(result) < len(obj):
                result["…"] = f"{len(obj)-len(result)} more"
            return result
        return f"<{type(obj).__name__}>"

    return visit(value)


def snapshot(session):
    variables = session.variables()
    values = session.interpreter.global_env.values
    rows = [{"name": name[:128], "type": kind, "value": preview(values["@" + name], 48)}
            for name, kind in islice(variables.items(), 64)]
    return {"version": 1, "bindings": rows, "total": len(variables), "last": session.last}


def register_inspection(shell, magics):
    def inspect_magic(data):
        if isinstance(data.obj, MethodType) and data.obj == magics.fjvars:
            return snapshot(magics.session)
        return None

    shell.inspector.mime_hooks[MIME] = inspect_magic
