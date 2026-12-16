# fj@lean roadmap

## Goal and boundary

Verify explicitly specified FJSON resource behavior against a trusted policy before execution. The Lean kernel checks a theorem about a formal model. Host adapters must enforce the same policy and the correspondence between the verified artifact and what actually runs.

## L01 — Resource plan certificate (implemented)

- Python CLI converts a bounded JSON plan or a literal FJSON `@quote` plan into Lean data.
- Lean 4 proves membership in the grant list, declared byte limits and the number of calls using `decide`.
- Supported grants mirror Studio resource operations: file read/create, HTTPS GET and named SQLite queries.
- Positive and negative tests run against pinned Lean 4.19.0 in CI.
- This checks declared plans. It does not evaluate arbitrary FJSON, verify SQL, establish information-flow security, or authorize Studio execution.

## L02 — Executable FJSON subset

- Define a small syntax and operational semantics for capability calls and sequencing, then implement a translator that rejects unsupported forms.
- Prove correspondence of the translator and the formal evaluator for the supported subset.
- Add bounded branching and only then consider closures and recursion with explicit fuel.
- Differential-test against the existing interpreter using shared fixtures.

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
