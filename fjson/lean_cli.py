"""Generate and check a Lean certificate for a declared resource-call plan."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
from urllib.parse import urlsplit

POLICY_SOURCE = Path(__file__).with_name("lean") / "Policy.lean"
LIMIT = 65536
OPERATIONS = {
    "read_file": ("readFile", "path"),
    "create_file": ("createFile", "path"),
    "https_get": ("httpsGet", "url"),
    "sqlite_query": ("sqliteQuery", "query"),
}


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path):
    with open(path, "rb") as stream:
        raw = stream.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("JSON input exceeds 64 KiB")
    return json.loads(raw, object_pairs_hook=unique_object,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("Invalid JSON number")))


def natural(value, name, maximum, minimum=0):
    if type(value) is not int or not minimum <= value <= maximum:
        raise ValueError(f"Invalid {name}")
    return value


def resource_string(value, operation):
    if not isinstance(value, str) or not value or len(value) > 2048:
        raise ValueError("Invalid resource")
    if any(0xD800 <= ord(c) <= 0xDFFF for c in value):
        raise ValueError("Invalid Unicode scalar")
    if operation in ("read_file", "create_file"):
        parts = value.split("/")
        if len(value) > 240 or len(parts) > 12 or not all(
            re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_. -]{0,79}", part)
            and part not in (".", "..") for part in parts
        ):
            raise ValueError("Invalid workspace path")
    elif operation == "https_get":
        url = urlsplit(value)
        if url.scheme != "https" or not url.hostname or url.username is not None or url.password is not None or url.fragment:
            raise ValueError("Expected HTTPS URL without credentials or fragment")
        if any(c.isspace() or ord(c) < 32 for c in value):
            raise ValueError("Invalid HTTPS URL")
        _ = url.port
    elif not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,47}", value):
        raise ValueError("Invalid SQLite query name")
    return value


def normalize(policy, plan):
    if not isinstance(policy, dict) or set(policy) - {"readPaths", "createPaths", "urls", "sqlite", "maxCalls", "maxBytes"}:
        raise ValueError("Invalid policy fields")
    grants = []
    for field, op in (("readPaths", "read_file"), ("createPaths", "create_file"), ("urls", "https_get")):
        values = policy.get(field, [])
        if not isinstance(values, list) or len(values) > 64:
            raise ValueError(f"Invalid {field}")
        grants.extend((op, resource_string(value, op)) for value in values)
    sqlite = policy.get("sqlite")
    if sqlite is not None:
        if not isinstance(sqlite, dict) or not isinstance(sqlite.get("queries"), dict) or len(sqlite["queries"]) > 32:
            raise ValueError("Invalid SQLite queries")
        grants.extend(("sqlite_query", resource_string(name, "sqlite_query")) for name in sqlite["queries"])
    max_calls = natural(policy.get("maxCalls", 8), "maxCalls", 24, 1)
    max_bytes = natural(policy.get("maxBytes", 16384), "maxBytes", 65536, 1)
    if not isinstance(plan, list) or len(plan) > 24:
        raise ValueError("Expected a list of at most 24 requests")
    requests = []
    for item in plan:
        if not isinstance(item, dict) or item.get("operation") not in OPERATIONS:
            raise ValueError("Invalid operation")
        op = item["operation"]
        field = OPERATIONS[op][1]
        if set(item) != {"operation", field, "bytes"}:
            raise ValueError(f"Expected operation, {field} and bytes")
        requests.append((op, resource_string(item[field], op), natural(item["bytes"], "bytes", 65536)))
    return grants, max_calls, max_bytes, requests


def lean_string(value):
    # Encode data as Unicode scalar values. No input is interpolated as Lean syntax.
    return "(String.mk [" + ", ".join(f"Char.ofNat {ord(c)}" for c in value) + "])"


def lean_grant(op, resource):
    return f"(⟨.{OPERATIONS[op][0]}, {lean_string(resource)}⟩ : FjLean.Grant)"


def policy_definition(grants, max_calls, max_bytes):
    gs = ", ".join(lean_grant(op, resource) for op, resource in grants)
    return f"def policy : FjLean.Policy := ⟨[{gs}], {max_calls}, {max_bytes}⟩\n"


def certificate(grants, max_calls, max_bytes, requests):
    rs = ", ".join(f"(⟨{lean_grant(op, resource)}, {size}⟩ : FjLean.Request)"
                   for op, resource, size in requests)
    return (POLICY_SOURCE.read_text(encoding="utf-8") + "\nnamespace FjLeanCertificate\n"
            + policy_definition(grants, max_calls, max_bytes)
            + f"def requests : List FjLean.Request := [{rs}]\n"
            + "theorem verified : FjLean.safe policy requests := by decide\n"
            + "end FjLeanCertificate\n")


def lean_json(value, depth=0):
    """Construct Lean JSON data without interpolating input as Lean syntax."""
    if depth > 128:
        raise ValueError("FJSON nesting limit exceeded")
    if value is None:
        return "Lean.Json.null"
    if type(value) is bool:
        return "Lean.Json.bool " + ("true" if value else "false")
    if type(value) is int and 0 <= value <= 65536:
        return f"(Lean.toJson ({value} : Nat))"
    if isinstance(value, str):
        if any(0xD800 <= ord(c) <= 0xDFFF for c in value):
            raise ValueError("Invalid Unicode scalar")
        return f"(Lean.Json.str {lean_string(value)})"
    if isinstance(value, list):
        return "(Lean.Json.arr #[" + ", ".join(lean_json(v, depth + 1) for v in value) + "])"
    if isinstance(value, dict):
        pairs = ", ".join(f"({lean_string(k)}, {lean_json(v, depth + 1)})" for k, v in value.items())
        if any(0xD800 <= ord(c) <= 0xDFFF for k in value for c in k):
            raise ValueError("Invalid Unicode scalar")
        return "(Lean.Json.mkObj [" + pairs + "])"
    raise ValueError("Unsupported FJSON value in program")


def program_certificate(grants, max_calls, max_bytes, program):
    return (POLICY_SOURCE.read_text(encoding="utf-8") + "\nnamespace FjLeanProgramCertificate\n"
            + policy_definition(grants, max_calls, max_bytes)
            + f"def source : Lean.Json := {lean_json(program)}\n"
            + "theorem verified : FjLean.verifyProgram policy source := by decide\n"
            + "end FjLeanProgramCertificate\n")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", required=True, help="Studio resource policy JSON")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--plan", help="Declared resource requests JSON")
    source.add_argument("--fjson", help="FJSON expression containing a quoted literal resource plan")
    source.add_argument("--program", help="FJSON capability program in the L02 subset")
    parser.add_argument("--lean", default="lean", help="Trusted Lean 4 executable")
    parser.add_argument("--emit", help="Write the generated Lean source for inspection")
    args = parser.parse_args(argv)
    try:
        if args.program:
            policy = normalize(read_json(args.policy), [])
            source = program_certificate(*policy[:3], read_json(args.program))
        elif args.fjson:
            expression = read_json(args.fjson)
            if not isinstance(expression, list) or len(expression) != 2 or expression[0] != "@quote":
                raise ValueError("Only a literal @quote FJSON expression is supported")
            plan = expression[1]
            source = certificate(*normalize(read_json(args.policy), plan))
        else:
            source = certificate(*normalize(read_json(args.policy), read_json(args.plan)))
        if args.emit:
            Path(args.emit).write_text(source, encoding="utf-8")
        with tempfile.TemporaryDirectory(prefix="fjlean-") as directory:
            file = Path(directory) / "Certificate.lean"
            file.write_text(source, encoding="utf-8")
            result = subprocess.run([args.lean, str(file)], cwd=directory, capture_output=True,
                                    text=True, timeout=30, check=False)
        if result.returncode:
            print(json.dumps({"verified": False, "status": "verification_failed",
                              "diagnostic": (result.stdout + result.stderr)[-3000:]}, ensure_ascii=True))
            return 1
        print(json.dumps({"verified": True, "status": "verified",
                          "certificateSha256": digest(source.encode()),
                          "scope": "fjson_program_subset" if args.program else "declared_resource_plan"}))
        return 0
    except (OSError, ValueError, TypeError, RecursionError, subprocess.TimeoutExpired) as error:
        print(json.dumps({"verified": False, "status": "error", "diagnostic": str(error)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
