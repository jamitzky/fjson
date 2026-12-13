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

Prefer standard JavaScript-style `for (item of iterable)` for value iteration. `for (key in object)` now iterates over object property keys, while `for (index in array)` yields string indices. The compiler lowers `in` through the new `@keys` primitive, implemented in both JavaScript and Python interpreters. `for...of` continues to iterate over array values. Earlier FJScript versions treated `in` as a value-iteration alias; use `of` when migrating such programs. Nested `for`/`while` loops and `break`/`continue` are implemented on this branch; CI validation for the latest control-flow changes is pending.

```js
let total = 0;
for (n of range(10)) { total = total + n; }
total; // 45
```

## Loop control (experimental)

`break` and `continue` work inside `for` and `while` loop bodies, including conditional branches and nested loops. The compiler lowers each body into a state vector plus a control flag (normal, break, continue). Each loop consumes its own flag, so an inner `break` does not exit an outer loop. This feature is undergoing CI validation.

```js
let total = 0;
for (i of range(8)) {
  if (i === 6) { break; }
  if (i % 2 === 0) { continue; }
  total = total + i;
}
total; // 9
```

Local declarations in loop bodies and structured `return` through nested control-flow blocks are not yet supported. Do not rely on complete JavaScript semantics.
