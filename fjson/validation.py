"""Optional, non-evaluating validation. Core 0.3 semantics remain unchanged."""
from __future__ import annotations

import json
import math
import re
from importlib.resources import files

from .interpreter import _SPECIAL, _is_name, _unique_object, _reject_constant

REGISTRY = json.loads(files(__package__).joinpath("function_registry.json").read_text(encoding="utf-8"))


def pointer(path, key):
    return path + "/" + str(key).replace("~", "~0").replace("/", "~1")


def diagnostic(code, path, message, severity="error"):
    return dict(code=code, instancePath=path, message=message, severity=severity)


def report(diagnostics):
    return {"status": "invalid" if any(d["severity"] == "error" for d in diagnostics)
            else "undetermined" if diagnostics else "valid", "diagnostics": diagnostics}


def parse_source(source):
    def finite_float(text):
        value = float(text)
        if not math.isfinite(value):
            raise ValueError("Non-finite number")
        return value
    return json.loads(source, object_pairs_hook=_unique_object, parse_constant=_reject_constant,
                      parse_float=finite_float)


def _json_boundary(value, max_depth, max_nodes):
    active = set()
    remaining = max_nodes

    def walk(v, depth):
        nonlocal remaining
        remaining -= 1
        if depth > max_depth or remaining < 0:
            raise ValueError("Validation resource limit exceeded")
        if v is None or type(v) in (str, bool, int):
            return
        if type(v) is float and math.isfinite(v):
            return
        if type(v) not in (list, dict):
            raise ValueError("Not a JSON value")
        if id(v) in active:
            raise ValueError("Cyclic JSON value")
        active.add(id(v))
        if isinstance(v, dict):
            if not all(isinstance(k, str) for k in v):
                raise ValueError("Object keys must be strings")
            children = v.values()
        else:
            children = v
        for child in children:
            walk(child, depth + 1)
        active.remove(id(v))

    walk(value, 0)


def validate_program(value, *, bindings=(), max_depth=150, max_nodes=100000):
    """Check source structure and statically known calls. Never evaluate expressions.

    `bindings` names are additional host/session bindings. Dynamic values are
    represented by None; unresolved names are reported as undetermined.
    """
    diagnostics = []
    remaining = max_nodes
    root = {name: None for name in REGISTRY if name not in _SPECIAL}
    root.update({name: None for name in bindings})
    for name in REGISTRY:
        if name in _SPECIAL:
            continue
        root[name] = ("arity", REGISTRY[name]["arity"], name)
    root.update({name: None for name in bindings})

    def add(code, path, message, severity="error"):
        if len(diagnostics) < 100:
            diagnostics.append(diagnostic(code, path, message, severity))

    def binding(name):
        return _is_name(name) and name not in _SPECIAL

    def visit(node, path, env, depth):
        nonlocal remaining
        remaining -= 1
        if depth > max_depth or remaining < 0:
            raise ValueError("validation resource limit exceeded")
        if isinstance(node, str):
            if node == "@":
                add("reference", path, "Invalid reference @")
            elif _is_name(node):
                if node not in env:
                    add("unresolved", path, "Unknown binding " + node, "warning")
                return env.get(node)
            return None
        if node is None or type(node) in (bool, int, float):
            if type(node) is float and not math.isfinite(node):
                add("number", path, "Non-finite number")
            return None
        if isinstance(node, dict):
            keys = list(node)
            if any(not isinstance(k, str) for k in keys):
                add("object", path, "Object keys must be strings")
                return None
            if any(k.startswith("@") for k in keys):
                if not all(binding(k) for k in keys):
                    add("bindings", path, "Mixed or invalid declaration keys")
                    return None
                for k, v in node.items():
                    env[k] = visit(v, pointer(path, k), env, depth + 1)
            else:
                for k, v in node.items():
                    visit(v, pointer(path, k), env.copy(), depth + 1)
            return None
        if not isinstance(node, list):
            add("value", path, "Not a JSON value")
            return None
        if not node:
            return None
        head = node[0]
        if isinstance(head, str) and head in _SPECIAL:
            count = len(node) - 1
            arity = REGISTRY[head]["arity"]
            if arity is not None and count not in (arity if isinstance(arity, list) else [arity]):
                add("arity", path, "Wrong number of operands for " + head)
                return None
            if head == "@quote":
                return None
            if head == "@function":
                params = node[1]
                names = list(params) if isinstance(params, (list, dict)) else []
                if not isinstance(params, (list, dict)) or not all(binding(n) for n in names) or len(set(names)) != len(names):
                    add("parameters", pointer(path, 1), "Expected distinct non-reserved @ names")
                    return None
                if isinstance(params, dict):
                    for k, v in params.items():
                        visit(v, pointer(pointer(path, 1), k), env.copy(), depth + 1)
                local = env.copy()
                local.update({n: None for n in names})
                visit(node[2], pointer(path, 2), local, depth + 1)
                return ("range", (0 if isinstance(params, dict) else len(names), len(names)))
            if head in ("@let", "@letrec"):
                b = node[1]
                if not isinstance(b, dict) or not all(binding(k) for k in b):
                    add("bindings", pointer(path, 1), "Expected binding object")
                    return None
                local = env.copy()
                if head == "@letrec":
                    local.update({k: None for k in b})
                for k, v in b.items():
                    local[k] = visit(v, pointer(pointer(path, 1), k), local, depth + 1)
                return visit(node[2], pointer(path, 2), local, depth + 1)
            for i, v in enumerate(node[1:], 1):
                visit(v, pointer(path, i), env.copy(), depth + 1)
            if head == "@apply":
                add("dynamic", path, "Dynamic call requires runtime checks", "warning")
            return None
        if head == "@":
            add("reference", pointer(path, 0), "Invalid reference @")
        if _is_name(head):
            sig = env.get(head)
            if head not in env:
                add("unresolved", pointer(path, 0), "Unknown binding " + head, "warning")
            elif sig and sig[0] == "arity":
                a = sig[1]
                if a is not None and len(node) - 1 not in (a if isinstance(a, list) else [a]):
                    add("arity", path, "Wrong number of arguments for " + head)
            elif sig and sig[0] == "range":
                if not sig[1][0] <= len(node) - 1 <= sig[1][1]:
                    add("arity", path, "Wrong number of arguments for " + head)
            elif sig is None:
                add("dynamic", path, "Callable value requires runtime checks", "warning")
            if sig and sig[0] == "arity":
                params = REGISTRY[sig[2]]["parameters"]
                for i, (arg, expected) in enumerate(zip(node[1:], params), 1):
                    # Only inspect literal scalars. References and expressions
                    # may have types that cannot be known without evaluation.
                    if isinstance(arg, str) and arg.startswith("@"):
                        continue
                    if isinstance(arg, str) and re.fullmatch(r"![A-Z][A-Za-z0-9_]*", arg):
                        continue
                    actual = ("Boolean" if type(arg) is bool else
                              "Number" if type(arg) in (int, float) else
                              "String" if isinstance(arg, str) else
                              "Null" if arg is None else None)
                    if actual and expected in ("Number", "String", "Boolean") and actual != expected:
                        add("type", pointer(path, i), "Expected " + expected)
            for i, v in enumerate(node[1:], 1):
                visit(v, pointer(path, i), env.copy(), depth + 1)
        else:
            for i, v in enumerate(node):
                visit(v, pointer(path, i), env.copy(), depth + 1)
        return None

    try:
        _json_boundary(value, max_depth, max_nodes)
    except (ValueError, RecursionError) as exc:
        return report([diagnostic("jsonValue", "", str(exc))])
    try:
        visit(value, "", root, 0)
    except (ValueError, RecursionError):
        add("limit", "", "Validation resource limit exceeded")
    return report(diagnostics)


def validate_source(source, **options):
    try:
        value = parse_source(source)
    except (ValueError, RecursionError) as exc:
        return report([diagnostic("json", "", str(exc))])
    return validate_program(value, **options)

# Deliberately bounded JSON Schema vocabulary. Unknown keywords are rejected so
# unsupported constraints cannot silently pass. References are local only.
_KEYWORDS = {"$schema", "$id", "$defs", "$ref", "title", "description", "type",
             "enum", "const", "minimum", "maximum", "exclusiveMinimum",
             "exclusiveMaximum", "minLength", "maxLength", "minItems",
             "maxItems", "items", "properties", "required", "additionalProperties",
             "minProperties", "maxProperties", "allOf", "anyOf", "oneOf", "not", "prefixItems"}
_TYPES = {"null", "boolean", "object", "array", "number", "integer", "string"}


def _equal(a, b):
    if type(a) is bool or type(b) is bool:
        return type(a) is type(b) and a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a == b
    if type(a) is not type(b):
        return False
    if isinstance(a, list):
        return len(a) == len(b) and all(_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(_equal(a[k], b[k]) for k in a)
    return a == b


def _type_matches(value, kind):
    number = type(value) in (int, float) and (type(value) is int or math.isfinite(value))
    return {"null": value is None, "boolean": type(value) is bool,
            "object": isinstance(value, dict), "array": isinstance(value, list),
            "number": number, "integer": number and value == int(value),
            "string": isinstance(value, str)}[kind]


def validate_data(value, schema, *, max_depth=100, max_nodes=100000):
    """Validate the documented JSON Schema 2020-12 subset, with local refs."""
    diagnostics = []
    remaining = max_nodes

    def tick(depth):
        nonlocal remaining
        remaining -= 1
        if depth > max_depth or remaining < 0:
            raise ValueError("Validation resource limit exceeded")

    def resolve(ref):
        if not isinstance(ref, str) or not (ref == "#" or ref.startswith("#/")):
            raise ValueError("Only local JSON Pointer references are supported")
        target = schema
        if ref != "#":
            for token in ref[2:].split("/"):
                token = token.replace("~1", "/").replace("~0", "~")
                if not isinstance(target, dict) or token not in target:
                    raise ValueError("Unresolved schema reference " + ref)
                target = target[token]
        return target

    def check(s, depth, seen):
        tick(depth)
        if type(s) is bool:
            return
        if not isinstance(s, dict):
            raise ValueError("Schema must be an object or boolean")
        if id(s) in seen:
            return
        seen.add(id(s))
        unknown = set(s) - _KEYWORDS
        if unknown:
            raise ValueError("Unsupported schema keyword " + sorted(unknown)[0])
        if "$schema" in s and s["$schema"] != "https://json-schema.org/draft/2020-12/schema":
            raise ValueError("Unsupported schema dialect")
        if "$id" in s and (depth != 0 or not isinstance(s["$id"], str)):
            raise ValueError("Only a root string $id is supported")
        if "$ref" in s:
            check(resolve(s["$ref"]), depth + 1, seen)
        if "type" in s:
            types = s["type"] if isinstance(s["type"], list) else [s["type"]]
            if not types or any(not isinstance(t, str) or t not in _TYPES for t in types):
                raise ValueError("Invalid schema type")
        if "enum" in s and (not isinstance(s["enum"], list) or not s["enum"]):
            raise ValueError("Invalid enum")
        for key in ("minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"):
            if key in s and not _type_matches(s[key], "number"):
                raise ValueError("Invalid " + key)
        for key in ("minLength", "maxLength", "minItems", "maxItems", "minProperties", "maxProperties"):
            if key in s and (type(s[key]) is not int or s[key] < 0):
                raise ValueError("Invalid " + key)
        if "required" in s and (not isinstance(s["required"], list) or
                not all(isinstance(k, str) for k in s["required"]) or
                len(set(s["required"])) != len(s["required"])):
            raise ValueError("Invalid required")
        for key in ("properties", "$defs"):
            if key in s:
                if not isinstance(s[key], dict):
                    raise ValueError("Invalid " + key)
                for child in s[key].values():
                    check(child, depth + 1, seen)
        for key in ("items", "additionalProperties", "not"):
            if key in s:
                check(s[key], depth + 1, seen)
        for key in ("allOf", "anyOf", "oneOf", "prefixItems"):
            if key in s:
                if not isinstance(s[key], list) or not s[key]:
                    raise ValueError("Invalid " + key)
                for child in s[key]:
                    check(child, depth + 1, seen)

    def evaluate(v, s, path, depth):
        tick(depth)
        errors = []
        def fail(code, message):
            if len(errors) < 100:
                errors.append(diagnostic(code, path, message))
        if s is True:
            return errors
        if s is False:
            fail("falseSchema", "Value is forbidden")
            return errors
        if "$ref" in s:
            errors.extend(evaluate(v, resolve(s["$ref"]), path, depth + 1))
        if "type" in s:
            kinds = s["type"] if isinstance(s["type"], list) else [s["type"]]
            if not any(_type_matches(v, k) for k in kinds):
                fail("type", "Unexpected value type")
                return errors
        if "const" in s and not _equal(v, s["const"]):
            fail("const", "Value differs from const")
        if "enum" in s and not any(_equal(v, x) for x in s["enum"]):
            fail("enum", "Value is not in enum")
        if _type_matches(v, "number"):
            for key, bad in (("minimum", lambda a,b: a < b), ("maximum", lambda a,b: a > b),
                             ("exclusiveMinimum", lambda a,b: a <= b), ("exclusiveMaximum", lambda a,b: a >= b)):
                if key in s and bad(v, s[key]):
                    fail(key, "Number violates " + key)
        for cls, low, high in ((str, "minLength", "maxLength"), (list, "minItems", "maxItems"),
                                (dict, "minProperties", "maxProperties")):
            if isinstance(v, cls):
                if low in s and len(v) < s[low]: fail(low, "Too few elements")
                if high in s and len(v) > s[high]: fail(high, "Too many elements")
        if isinstance(v, list) and "prefixItems" in s:
            for i, child in enumerate(s["prefixItems"][:len(v)]):
                errors.extend(evaluate(v[i], child, pointer(path, i), depth + 1))
                if errors: return errors[:100]
        if isinstance(v, list) and "items" in s:
            start = len(s.get("prefixItems", []))
            for i in range(start, len(v)):
                item = v[i]
                errors.extend(evaluate(item, s["items"], pointer(path, i), depth + 1))
                if len(errors) >= 100: break
        if isinstance(v, dict):
            for key in s.get("required", []):
                if key not in v:
                    fail("required", "Missing property " + key)
            props = s.get("properties", {})
            for key, item in v.items():
                child = props.get(key, s.get("additionalProperties", True))
                errors.extend(evaluate(item, child, pointer(path, key), depth + 1))
                if len(errors) >= 100: break
        for key in ("allOf", "anyOf", "oneOf"):
            if key in s:
                results = []
                count = 0
                for child in s[key]:
                    result = evaluate(v, child, path, depth + 1)
                    results.append(result)
                    count += not result
                    if (key == "anyOf" and count) or (key == "oneOf" and count > 1):
                        break
                if key == "allOf":
                    for r in results: errors.extend(r)
                elif (key == "anyOf" and not count) or (key == "oneOf" and count != 1):
                    fail(key, "Value does not satisfy " + key)
        if "not" in s and not evaluate(v, s["not"], path, depth + 1):
            fail("not", "Value satisfies forbidden schema")
        return errors[:100]

    try:
        _json_boundary(schema, max_depth, max_nodes)
        _json_boundary(value, max_depth, max_nodes)
        check(schema, 0, set())
        diagnostics = evaluate(value, schema, "", 0)
    except (ValueError, RecursionError) as exc:
        diagnostics = [diagnostic("schema", "", str(exc) if isinstance(exc, ValueError)
                                  else "Validation resource limit exceeded")]
    return report(diagnostics)
