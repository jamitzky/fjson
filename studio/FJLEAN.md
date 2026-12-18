# fj@lean integration contract

The first deliverable is a standalone CLI named fj2lean. Studio integration follows the reference model and CLI. Studio remains usable offline without Lean.

## Proposed commands

- fj2lean export program.fjson — emit Lean source and source mapping.
- fj2lean check program.fjson --policy pure — check required properties.
- fj2lean authorize program.fjson --certificate program.cert — verify a bound certificate for a supported backend.

These commands are planned and are not available in L00.

## Frontends

FJ@nice, FJScript and fjR lower through their existing compilers. Verification applies to the resulting FJSON AST. Source-level guarantees also require frontend correctness. Do not duplicate parsers in fj2lean.

## Studio

A future Verify view should show supported features, policy, diagnostics, generated Lean and proof status. Distinguish unsupported, unknown, timeout, rejected and proven. A browser export alone cannot establish execution authorization. Any local verification service must be authenticated and isolated from untrusted proof elaboration.
