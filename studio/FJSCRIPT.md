# FJScript frontend (experimental)

FJScript is a JavaScript-like **source syntax** compiled into the FJSON AST. It does not execute JavaScript and does not expose browser globals.

Initial compiler: `studio/fjscript.mjs`, exported function `translateScript(source)`.

Implemented in the first increment: numeric/boolean/null/string literals, arithmetic and comparisons, logical expressions, conditional expressions, function calls, single-parameter arrow functions, arrays, objects, indexing/property access, and immutable `const` bindings. All `const` declarations lower into nested `@let` forms.

Example:

```js
const x = 5;
x * x;
```

Compiles to:

```json
["@let", {"@x": 5}, ["@times", "@x", "@x"]]
```

**Second increment:** Function declarations, simple function-body `return`, `if/else` blocks, `for (x in iterable)` and `while (condition)` now lower to `@letrec`/`@if`. Loop bodies support assignments and expression statements. Loop-carried `let` state is passed explicitly through recursive calls. Recursive execution is subject to interpreter depth and step limits.

**Third increment:** Mutable local `let` declarations and simple `x = expression;` assignments are lowered into lexical `@let` rebinding. `for`/`while` now pass loop-carried mutable state as parameters of a recursive `@letrec` function and return the final state for subsequent statements. Loop bodies currently support only assignment and expression statements; nested control flow and declarations are not yet supported inside these bodies.

**Not yet supported:** `break`, `continue`, nested loops/conditionals inside loop bodies, early/nested `return`, `try/catch`, quote/core escape hatches, Python compiler parity. Scope analysis is provisional; shadowing and function-local state need further validation. These require further control-flow lowering and must not be interpreted as available features.

Run smoke tests with `node js/test-fjscript.mjs`.

Next milestones: (1) robust lexical scope and SSA validation, (2) break/continue and structured return, (3) cross-runtime conformance and browser smoke tests. Studio tabs, worker integration, and standalone bundling are implemented on this branch.

## Validation status

The compiler was syntax-checked and its AST generation smoke-checked for stateful `for`, stateful `while`, and function declarations on 2026-12-13. Node interpreter and Studio regression tests passed in GitHub Actions run 49164777162. The offline Chromium browser step was still running when this documentation was updated; full workflow success is not yet confirmed. The initial prototype had escaped-newline syntax errors and stale loop lowering; these were corrected in the branch. Nested loop bodies and `break`/`continue` remain unsupported.

## Iteration syntax

Prefer standard JavaScript-style `for (item of iterable)` for value iteration. `for (key in object)` now iterates over object property keys, while `for (index in array)` yields string indices. The compiler lowers `in` through the new `@keys` primitive, implemented in both JavaScript and Python interpreters. `for...of` continues to iterate over array values. Earlier FJScript versions treated `in` as a value-iteration alias; use `of` when migrating such programs. Nested `for`/`while` loops and `break`/`continue` are implemented on this branch and covered by CI regression tests.

```js
let total = 0;
for (n of range(10)) { total = total + n; }
total; // 45
```

## Loop control (experimental)

`break` and `continue` work inside `for` and `while` loop bodies, including conditional branches and nested loops. The compiler lowers each body into a state vector plus a control flag (normal, break, continue). Each loop consumes its own flag, so an inner `break` does not exit an outer loop. This feature is covered by CI regression tests.

```js
let total = 0;
for (i of range(8)) {
  if (i === 6) { break; }
  if (i % 2 === 0) { continue; }
  total = total + i;
}
total; // 9
```

Local `let`/`const` declarations in loop bodies are supported. Structured `return` through nested loops is not yet supported. Do not rely on complete JavaScript semantics.

## Architecture contract: frozen Core 0.3

**FJScript adapts to FJSON, never the other way around.** The pipeline is
`FJScript source → FJSON AST → FJSON Core 0.3 interpreter`.
The Core 0.3 specification is frozen: frontend convenience syntax must not require new core special forms or changes to existing primitive semantics. Ordinary library functions may be registered independently, but must not be confused with new core constructs.

- `let` assignments lower to lexical `@let` rebinding; they do not introduce mutable core cells.
- `for` and `while` lower to recursive `@letrec` functions with explicitly threaded state.
- `if/else` lowers to `@if`, threading modified outer bindings where needed.
- `break` and `continue` lower to compiler-generated control tags consumed by the nearest loop.
- Future structured `return` lowering will carry state, control tag and optional return value without adding core primitives.
- The frontend owns lexical binding resolution. Add stable binding identities to the existing scope stack as needed; avoid a wholesale JavaScript-compatible runtime or global AST hygiene pass.
- Unsupported JavaScript constructs must produce explicit compiler diagnostics, not silent approximations.

FJScript is **JavaScript-like syntax with FJSON semantics**, not an ECMAScript implementation. In particular, prototypes, `this`, `eval`, JavaScript coercion rules, and complete object semantics are not compatibility goals.

### Implementation milestones

1. Attach stable binding IDs to scope entries; resolve assignments by binding identity rather than token-name heuristics. Preserve shadowing and detect mixed local/outer writes.
2. Use binding identities to select the state vector for `if/else` and nested loops, without changing Core 0.3.
3. Unify control-flow lowering as `(state, control, value)` for normal execution, `break`, `continue`, and `return`. Keep loop control local and propagate function returns outward.
4. Add interpreter-level regression tests for shadowing, nested loops, early return, and unsupported syntax; require green CI before merging.

### Binding identity rollout

The scope stack now stores `{id, name, kind}` per declaration. Lookup and assignment eligibility resolve the nearest declaration, so shadowed names are distinct at the frontend level. Existing AST emission still uses source-level names; the next step is to carry binding identities through state-vector selection and generate unique names only when simultaneous shadowed bindings require it. This metadata-only stage intentionally does **not** claim to fix mixed shadowing and outer assignments yet.

### Targeted lowering for loop-local shadowing

Loop-local declarations that shadow an outer name now receive a unique emitted FJSON binding name derived from their declaration identity. Their references and assignments resolve through the existing lexical scope stack; unaffected names retain their spelling. This deliberately avoids a global renaming pass and leaves the frozen Core unchanged. The loop's state vector still carries outer mutable bindings under their existing emitted names, so local shadow bindings do not overwrite outer variables on loop exit. Regression cases cover `const` and `let` shadowing plus nested loops. Mixed shadowing and outer writes in ordinary `if/else` statements remain separately guarded until binding-aware branch state selection is finished.
