# fj@lean development plan

**L02 • 2026-12-16 • CLI and importer checked in CI.**

This is the working roadmap for fj@lean in jamitzky/fjson. Keep this file as the single milestone checklist. The [Studio plan](PLAN.md) tracks Studio separately. No verifier, proof certificate or execution permission ships with L00.

## Resume here

1. Inspect the current branch, merged PRs, CI and [repository instructions](AGENTS.md). Compare this checklist with actual files before starting the next unchecked card.
2. Read the [matrix](lean/SEMANTICS-MATRIX.md), [CLI and Studio contract](studio/FJLEAN.md) and [fixture inventory](verification/fixtures/l00.json). Resolve discrepancies against [Core](CORE.md), [grammar](GRAMMAR.ebnf), [semantics](SEMANTICS.md) and [host security](SECURITY.md).
3. Start L01 in `lean/`. Pin Lean 4 in `lean-toolchain`, add `lakefile.toml`, a library root `FJSON.lean`, definitions in `FJSON/Basic.lean` and proof examples in `Tests.lean`. Keep the first build independent of Mathlib and Studio. Do not require Lean for ordinary Python or Studio users.
4. Record the PR, commands, results, unsupported cases and next card here after each increment. Mark a card complete only with evidence for its acceptance criteria.

## Architecture and scope

The initial consumer is a standalone CLI named `fj2lean`. FJ@nice, FJScript and fjR use their existing compilers. Raw FJSON joins at the same Core AST boundary. Core 0.3 stays frozen. Contracts and host policies live outside the program. Python, CI, HPC and eventually Studio consume a shared machine-readable result.

The first proof concerns a closed expression in a Lean model. Claims about input bytes additionally depend on parsing and translation. Claims about original source require frontend correspondence. Execution claims require a bound backend and host environment. Track each assumption explicitly in every report.

| Planned interface | Result | Boundary |
|---|---|---|
| `fj2lean export program.fjson` | Deterministic Lean representation and source locations | No proof claim |
| `fj2lean check program.fjson --policy pure` | Supported fragment, types, effects and open obligations | No execution |
| `fj2lean verify program.fjson --policy pure` | Checked statements and dependencies | Scoped to the model |
| `fj2lean authorize program.fjson --certificate program.cert` | Loader decision for the selected target and trusted policy | Enabled only after L11 |

Version the JSON report and document exit codes. Include program identity, semantics, policy, target, required properties, assumptions and locations. Keep PROVEN, DISPROVEN (checked counterexample), UNKNOWN, TIMEOUT, UNSUPPORTED and input/tool errors distinct. Only a separate loader may authorize. Missing evidence, unsupported cases and stale results leave execution denied.

## Milestones and acceptance tests

### Model and CLI

- [x] **L00 — Design.** Document boundaries, semantics matrix, fixtures and handoff. Only the arithmetic fixture currently contains a concrete AST. The other three entries are test specifications.
- [x] **L01 — Reference model.** Define typed closed Int and Bool literals, binary integer addition and multiplication. Use a total evaluator. Prove the arithmetic example equals 23 and addition of zero preserves evaluation for every integer expression. Include a negative typing test and a Boolean example. Run `cd lean && lake build && lake env lean Tests.lean` locally or in pinned CI. Check theorem dependencies and ensure the test file runs in CI. No JSON import required yet.
- [x] **L02 — CLI and importer.** Parse actual Core input as data. Bound input size, nesting and numeric width. Reject duplicate keys before object conversion, retain declaration order, distinguish calls from data, and reject unsupported names, floats, wrong arities and type mismatches with a JSON path. Restrict arithmetic to fixed initial bindings. Test repeatable export, escaping, malformed input, and that generated Lean checks. Compare fixtures with the Python and JS interpreters and available frontend output. Record skipped frontends. Separate mathematical Int from runtime profiles and check intermediate bounds.
- [ ] **L03 — Bindings.** Model quotation, sequential @let, lexical @function closures, defaults and @apply. Test shadowing, captured values, evaluation order and already evaluated arguments. Treat unsupported declaration forms explicitly.
- [ ] **L04 — Control and recursion.** Add @if, @and, @or, @try and @letrec. Test lazy branches, recursive names, error classes and uncaught SecurityError. Define fuel accounting and distinguish exhaustion from program errors. A bounded evaluator alone establishes no termination or runtime resource bound for the program.

### Security and proof obligations

- [ ] **L05 — Type checking.** Prove successful checking implies well-typed output for the supported AST. Relate the typed evaluator to the source evaluation relation. Document unresolved dynamic features and test invalid operands.
- [ ] **L06 — Effects.** Define traces including finite prefixes, failures and argument effects. Prove every observable effect is covered by the analysis. Test nested calls, closures, recursion, @apply and @try. Unknown host bindings fail closed.
- [ ] **L07 — Policy.** Prove acceptance under an independent pure policy excludes modeled external effects. For host operations require all declared effects, exact operation IDs and resource scopes. Retain runtime grants. Reject a reachable conditional host call even when the ordinary test input skips it.
- [ ] **L08 — Contracts.** Bind externally required preconditions and postconditions to the program. Prove the polynomial identity and nonnegativity over exact Int. For an HPC example distinguish per-job node limits from aggregate budgets. Require separate evidence for termination and resource bounds.
- [ ] **L09 — Information flow.** Specify public observations, exceptions, termination sensitivity, permitted declassification and excluded channels. Test direct disclosure and public output chosen by a secret condition. Prove a scoped noninterference theorem including control dependence before advertising this property.

### Execution and integration

- [ ] **L10 — Certificates.** Isolate untrusted elaboration with resource limits and a fixed import environment. Check the exact required theorem and transitive axiom allowlist. Reject sorry, unrelated theorems and unauthorized dependencies. Bind trusted evidence to program bytes, resolved bindings, contracts, policy, semantics, toolchain, backend and artifact. Test mutation and replay under changed policy. A digest or process exit code alone is insufficient.
- [ ] **L11 — First backend.** Coordinate with Studio S4 execution contracts. Choose one supported target, document the trusted computing base and establish correspondence or translation validation. Verify the exact artifact loaded, prevent unchecked fallback and test stale grants, changed executables and resource exhaustion. Keep isolation for unverified components.
- [ ] **L12 — Clients.** Add Python access and Studio Verify view with source diagnostics and offline export. Use an authenticated, isolated verifier for actual checks. Invalidate results on edits. Test offline Chromium parity, error display and absence of implicit execution. Update IDE handbook and review Help → About.
- [ ] **L13 — LLM loop.** Allow bounded program/proof repair with immutable external goals. Test that changing the policy or replacing the requested theorem never yields authorization. Measure attempts and proof cost.
- [ ] **L14 — Evaluation.** Compare equivalent workloads and stated protections across in-process execution, Wasm and container or MicroVM baselines. Separate cold and warm starts, proof generation, checking, loading and repeated execution. Publish latency distributions, memory, throughput, certificate size and amortization point with reproducible versions. Treat zero overhead as an untested hypothesis.

## Demonstrators

| Fixture | Expected evidence | First checkpoint |
|---|---|---|
| arithmetic | `["@plus",3,["@times",4,5]]` evaluates to 23 | L01 model, L02 input |
| identity | For all integer x, x² + 2x + 1 equals (x + 1)² and is nonnegative | L08 |
| conditional-host | Pure policy rejects a possible forbidden operation | L07 |
| implicit-flow | Public behavior selected by a secret fails the chosen policy | L09 |

Promote each description to executable positive and negative fixtures at its checkpoint. An unsupported input is not evidence that a security analysis detected a violation.

## Release and research notes

Keep CI for Lean separate from the ordinary runtime dependency path. Run affected regression suites and record exact results. Follow repository About, standalone and merge instructions. Later research includes namespaces, logic and graph modules, verified optimizer rewrites, IEEE-754 error bounds, J arrays, tensors, autodiff, WASM and GPU translation. Each extension needs its own semantics and tests.

**L00 handoff.** The current branch contains planning documents and a JSON fixture inventory. No runtime, Core, packaging or Studio UI change. About reviewed at Studio 0.5.1. Next evidence needed is a successful pinned Lean build and checked L01 examples.

**L02 handoff.** [PR #97](https://github.com/jamitzky/fjson/pull/97) adds the standalone Python CLI and strict JSON importer. [CI 49812855617](https://github.com/jamitzky/fjson/actions/runs/49812855617) passed for commit 0050aaaf, including Python tests and Lean checking of exported arithmetic. The importer supports closed exact integers, Booleans and fixed binary @plus and @times. The check command reports structural support. Authorization and runtime correspondence remain open. Next start L03 with lexical binding and function semantics.

**L03a handoff.** Typed lexical environments, sequential bindings and unary closures implemented in `lean/FJSON/Bindings.lean`. CI evidence pending. L03 remains open: quotation, defaults, general argument lists, source translation and operational correspondence still required. No Studio or Core change.

**L03b (partial).** L03a CI [49824819619](https://github.com/jamitzky/fjson/actions/runs/49824819619) passed. Added pure curried binary function and single optional parameter model with captured default and explicit override theorems. New CI pending. Currying is not a general Core arity implementation. Quote, arbitrary argument lists, source import and operational correspondence remain open. No Core or Studio change.

**L03c partial.** Fixed dependent-type elaboration in the default example. Added JSON quotation and a theorem for applying a function to an already quoted value. [CI 49837473515](https://github.com/jamitzky/fjson/actions/runs/49837473515) passed for 47d8c250. L03 remains open. Next implement ordered argument binding and source import, with Python and JS comparison fixtures. Core and Studio unchanged.

**L03d (partial).** Experimental `--bindings` imports sequential local bindings, unary Int functions, lexical references, single-argument application and restricted JSON quotation. [CI 49841934824](https://github.com/jamitzky/fjson/actions/runs/49841934824) passed the exported capture example with a Lean result proof and Python/JS runtime comparisons. The Python lowering is unverified. General arities, default-parameter import, quoted objects and a formal translation correspondence remain open. L03 stays unchecked. No execution authorization is available.
