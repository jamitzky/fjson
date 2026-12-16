#!/usr/bin/env python3
"""Export a restricted FJSON Core expression to the L01 Lean model."""
import argparse
import json
from pathlib import Path
import sys

MAX_BYTES = 65536
MAX_DEPTH = 64
MAX_DIGITS = 100

class InputError(ValueError):
    pass

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise InputError("duplicate key: " + key)
        result[key] = value
    return result

def integer(token):
    if len(token.lstrip("-")) > MAX_DIGITS:
        raise InputError("integer exceeds digit limit")
    return int(token)

def reject_number(token):
    raise InputError("unsupported numeric literal: " + token[:40])

def load_source(path):
    with open(path, "rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise InputError("input exceeds byte limit")
    try:
        return json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object,
                          parse_int=integer, parse_float=reject_number,
                          parse_constant=reject_number)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as exc:
        raise InputError("invalid or excessively nested JSON") from exc

def translate(value, path="$", depth=0):
    if depth > MAX_DEPTH:
        raise InputError(path + ": nesting limit exceeded")
    if type(value) is bool:
        return "bool", "(.bool " + str(value).lower() + ")", value
    if type(value) is int:
        return "int", "(.int (" + str(value) + " : Int))", value
    if not isinstance(value, list) or len(value) != 3:
        raise InputError(path + ": expected integer, boolean or binary call")
    op = value[0]
    if type(op) is not str or op not in ("@plus", "@times"):
        raise InputError(path + "[0]: unsupported operation")
    lt, left, lv = translate(value[1], path + "[1]", depth + 1)
    rt, right, rv = translate(value[2], path + "[2]", depth + 1)
    if lt != "int" or rt != "int":
        raise InputError(path + ": integer operands required")
    ctor = "add" if op == "@plus" else "mul"
    result = lv + rv if ctor == "add" else lv * rv
    # Bound generated numeral size and work for deeply nested products.
    if result.bit_length() > 4096:
        raise InputError(path + ": result exceeds bit limit")
    return "int", f"(.{ctor} {left} {right})", result

def export(value):
    ty, expr, result = translate(value)
    literal = str(result).lower() if ty == "bool" else f"({result} : Int)"
    return (f"import FJSON\n\nopen FJSON\n\ndef program : Expr .{ty} :=\n"
            f"  {expr}\n\ntheorem program_value : eval program = {literal} := by rfl\n"
            "\n#print axioms program_value\n")

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["export", "check"])
    parser.add_argument("input", type=Path)
    parser.add_argument("--bindings", action="store_true", help="enable experimental lexical fragment")
    args = parser.parse_args(argv)
    try:
        value = load_source(args.input)
        if args.bindings:
            from bindings_lower import lower, export_bound
            if args.command == "export":
                sys.stdout.write(export_bound(value))
            else:
                ty, _ = lower(value)
                print(json.dumps({"status": "SUPPORTED", "type": ty, "proof_checked": False}, sort_keys=True))
        elif args.command == "export":
            sys.stdout.write(export(value))
        else:
            ty, _, _ = translate(value)
            print(json.dumps({"status": "SUPPORTED", "type": ty,
                              "proof_checked": False}, sort_keys=True))
    except (ValueError, OSError, RecursionError) as exc:
        print(str(exc), file=sys.stderr)
        return 2
    return 0

if __name__ == "__main__":
    sys.exit(main())
