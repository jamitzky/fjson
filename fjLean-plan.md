# fj@lean roadmap

## Goal and boundary

Verify explicitly specified FJSON resource behavior against a trusted policy before execution. The Lean kernel checks a theorem about a formal model. Host adapters must enforce the same policy and the correspondence between the verified artifact and what actually runs.

## L01 — Resource plan certificate (implemented)

- Python CLI converts a bounded JSON plan or a literal FJSON `@quote` plan into Lean data.
- Lean 4 proves membership in the grant list, declared byte limits and the number of calls using `decide`.
- Supported grants mirror Studio resource operations: file read/create, HTTPS GET and named SQLite queries.
- Positive and negative tests run against pinned Lean 4.19.0 in CI.
- This checks declared plans. It does not evaluate arbitrary FJSON, verify SQL, establish information-flow security, or authorize Studio execution.

## L02a — Executable FJSON subset (implemented)

The CLI accepts a deliberately small FJSON program grammar with `--program`.
The Lean decoder checks the JSON structure with a depth limit of 128. Supported forms are

- `["@quote", null]` to stop.
- `["@let", {"@discard": ["@apply", "@resource", ["@quote", [request]]]}, next]` to invoke a host capability and continue.
- `["@if", condition, yes, no]` with a Boolean literal or the immutable host-provided `@flag`.

Both values of the flag are checked. The call budget applies to each complete path. A literal condition can make a branch unreachable, but both branches must still decode. Resource results are discarded. The host must supply a Boolean flag and the resource binding.

Lean defines a trace semantics and a big-step execution relation. Theorems establish their agreement, safety of all modeled executions of a verified program, and safety of prefixes. Differential tests compare both flag values against the existing Python FJSON interpreter with a recording host stub.

The Python JSON-to-Lean serialization and correspondence to the production interpreter remain trusted/tested boundaries. The theorem covers the Lean model. It does not certify the host implementation or authorize real I/O.

## L02b — Extend and justify the model

- Specify and prove the JSON decoder correspondence to an independent source-level semantics.
- Extend conditions and value handling only with explicit semantics and differential tests.
- Consider closures and recursion with explicit fuel after the initial subset is stable.

## L03 — Certificate-bound execution

- Bind the checked AST, policy, semantics version and backend identity to the execution artifact.
- Introduce a trusted CLI gate that rechecks certificates and executes only the exact checked artifact.
- Enforce actual byte and call budgets in host adapters. Reject stale or mismatched artifacts.
- Specify failure and cancellation behavior and test adversarial inputs.

## L04 — Information flow

- Model source/sink labels and explicit and implicit flows.
- State and prove an appropriate noninterference property for the supported semantics.
- Include exceptional paths, branching and capability effects in the model.

## L05 — Studio integration and evaluation

- Connect a local CLI service to Studio only after defining authentication and transport.
- Show policy, certificate status and rejection reasons in the Agent panel.
- Benchmark verification and execution against existing isolation approaches. Document the trusted computing base and residual risks.

## Running L01

Install Lean 4.19.0 and put `lean` on PATH. From the repository root:

```sh
python -m fjson.lean_cli --policy examples/fjlean/policy.json --fjson examples/fjlean/allowed.fjson --emit /tmp/Certificate.lean
python -m fjson.lean_cli --policy examples/fjlean/policy.json --plan examples/fjlean/denied.json
```

Exit 0 means the generated theorem checked, 1 means verification failed, and 2 means invalid input or a tool error. `--emit` writes source for inspection, including on failure. The reported hash identifies the generated source. It is not a signed authorization token. The CLI trusts the installed Lean executable and the bundled policy definitions.

The supported FJSON expression is exactly `["@quote", [...requests...]]`. Request entries declare `operation`, the corresponding `path`, `url` or `query`, and `bytes`. Sizes are declarations. Runtime enforcement and binding to real effects remain L03 work. Resource strings are compared exactly as supplied, without URL canonicalization.

## Running L02a

```sh
python -m fjson.lean_cli --policy examples/fjlean/policy.json --program examples/fjlean/program.fjson --emit /tmp/Program.lean
```

The example checks both branches. A rejected or unsupported program produces a nonzero exit. The declared byte counts remain metadata. No resource call is executed by the CLI.
