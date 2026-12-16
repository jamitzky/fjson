import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from fjson.interpreter import Interpreter, Native
from fjson.lean_cli import (POLICY_SOURCE, lean_grant, lean_json, normalize,
                            policy_definition)

ROOT = Path(__file__).resolve().parents[1]
LEAN = os.environ.get("FJLEAN_TEST_LEAN") or shutil.which("lean")
POLICY = {"readPaths": ["input/a.txt"], "createPaths": ["out.txt"],
          "urls": ["https://example.org/data"],
          "sqlite": {"queries": {"by_id": "SELECT 1"}},
          "maxCalls": 2, "maxBytes": 100}


def invoke(request, rest=None):
    return ["@let", {"@discard": ["@apply", "@resource", ["@quote", [request]]]},
            ["@quote", None] if rest is None else rest]


def trace_interpreter(program, flag):
    calls = []
    vm = Interpreter()
    vm.global_env.values["@flag"] = flag
    vm.global_env.values["@resource"] = Native("@resource", 1, lambda request: calls.append(request))
    vm.eval(program)
    return calls


def run_cli(program, policy=POLICY):
    with tempfile.TemporaryDirectory() as d:
        p, s = Path(d) / "policy.json", Path(d) / "program.json"
        p.write_text(json.dumps(policy))
        s.write_text(json.dumps(program))
        return subprocess.run([sys.executable, "-m", "fjson.lean_cli", "--lean", LEAN,
                               "--policy", str(p), "--program", str(s)], cwd=ROOT,
                              capture_output=True, text=True, timeout=40)


@unittest.skipUnless(LEAN, "Lean 4 toolchain not installed")
class LeanProgramTests(unittest.TestCase):
    def test_branch_and_sequence_match_interpreter(self):
        read = {"operation": "read_file", "path": "input/a.txt", "bytes": 20}
        query = {"operation": "sqlite_query", "query": "by_id", "bytes": 10}
        create = {"operation": "create_file", "path": "out.txt", "bytes": 30}
        program = ["@if", "@flag", invoke(read, invoke(create)), invoke(query)]
        result = run_cli(program)
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertTrue(json.loads(result.stdout)["verified"])
        # Compare formal traces with the existing FJSON interpreter for both inputs.
        source = POLICY_SOURCE.read_text() + "\nnamespace TraceTest\n"
        source += "def source : Lean.Json := " + lean_json(program) + "\n"
        for flag in (False, True):
            requests = normalize(POLICY, trace_interpreter(program, flag))[3]
            rs = ", ".join(f"(⟨{lean_grant(op, resource)}, {size}⟩ : FjLean.Request)"
                           for op, resource, size in requests)
            b = str(flag).lower()
            source += (f"example : ((FjLean.decodeProgram 128 source).map (fun p => p.trace {b}))"
                       f" = some [{rs}] := by decide\n")
        source += "end TraceTest\n"
        with tempfile.TemporaryDirectory() as d:
            file = Path(d) / "Trace.lean"
            file.write_text(source)
            proof = subprocess.run([LEAN, str(file)], capture_output=True, text=True, timeout=30)
            self.assertEqual(proof.returncode, 0, proof.stdout + proof.stderr)

    def test_both_branches_and_cumulative_budget(self):
        read = {"operation": "read_file", "path": "input/a.txt", "bytes": 1}
        bad = {"operation": "read_file", "path": "secret.txt", "bytes": 1}
        for program in (["@if", "@flag", invoke(bad), invoke(read)],
                        invoke(read, invoke(read, invoke(read))),
                        invoke({**read, "bytes": 101}),
                        ["@if", "@unknown", ["@quote", None], ["@quote", None]],
                        ["@letrec", {}, ["@quote", None]],
                        ["@apply", "@resource", ["@quote", [read]]],
                        ["@let", {"@other": ["@apply", "@resource", ["@quote", [read]]]},
                         ["@quote", None]]):
            result = run_cli(program)
            self.assertNotEqual(result.returncode, 0, result.stdout)
            self.assertFalse(json.loads(result.stdout)["verified"])

    def test_literal_conditions_and_empty_program(self):
        unreachable = invoke({"operation": "read_file", "path": "secret.txt", "bytes": 1})
        for program in (["@quote", None],
                        ["@if", False, unreachable, ["@quote", None]],
                        ["@if", True, ["@quote", None], ["@quote", None]]):
            result = run_cli(program)
            self.assertEqual(result.returncode, 0, result.stdout)


if __name__ == "__main__":
    unittest.main()
