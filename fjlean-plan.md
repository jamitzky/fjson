# fj@lean development plan

## Goal

Add a standalone fj2lean CLI and Lean reference model to FJSON, with optional Studio integration. Preserve frozen Core 0.3 and reuse existing frontend compilers. Security authorization is scoped to explicit policies and execution backends.

## Milestones

| ID | Deliverable | Acceptance |
|---|---|---|
| L00 | Architecture and semantic inventory | Document supported fragment, trust assumptions and fixtures |
| L01 | Lean 4 project with pinned toolchain | lake build passes; integer and Boolean reference semantics and proofs |
| L02 | fj2lean export | Deterministic import of supported Core AST; reject unsupported constructs |
| L03 | Functions and bindings | Lexical closures, application and scope conformance |
| L04 | Fuel and errors | Model recursion, evaluation order, errors and exhaustion |
| L05 | Type checking | Soundness for supported fragment |
| L06 | Effect analysis | Conservative effect analysis proved sound |
| L07 | Policy checking | Prove accepted programs respect independent policies |
| L08 | Contracts | Check externally specified functional and parameter properties |
| L09 | Information flow | Model data and control dependencies; prove scoped noninterference |
| L10 | Certificates | Bind proofs to program, policy, semantics and backend |
| L11 | Execution | Validate one backend and enforce loader authorization |
| L12 | Studio | Export and display diagnostics and verified status |
| L13 | LLM loop | Generate, check and repair candidates |
| L14 | Benchmarks | Compare equivalent workloads and security assumptions |

## L00 status

Architecture, scope and example fixtures defined. No Lean verifier or execution authorization is implemented in this milestone.

## Sequencing

Begin with pure exact arithmetic in the formal model. Map it to actual runtime numeric semantics before claiming backend equivalence. Functions, recursion, host calls and floating point require separate work. Studio and fjR development can proceed independently.

## Release gates

Run existing regression tests and Lean CI when available. Review Help → About for each PR and update visible version information when appropriate. Keep Core 0.3 unchanged. Record unsupported cases explicitly. Never authorize execution from a successful export alone.
