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

**Second increment:** Function declarations, simple function-body `return`, `if/else` blocks, `for (x in iterable)` and `while (condition)` now lower to `@letrec`/`@if`. Loops currently support expression/effect bodies only; they do **not** yet carry mutable local variables across iterations. The `while` condition must be able to change via permitted effects or the loop may not terminate. Recursive execution is subject to interpreter depth and step limits.\n\n**Third increment:** Mutable local `let` declarations and simple `x = expression;` assignments are lowered into lexical `@let` rebinding. `for`/`while` now pass loop-carried mutable state as parameters of a recursive `@letrec` function and return the final state for subsequent statements. Loop bodies currently support only assignment and expression statements; nested control flow and declarations are not yet supported inside these bodies.\n\n**Not yet supported:** `break`, `continue`, nested loops/conditionals inside loop bodies, early/nested `return`, `try/catch`, quote/core escape hatches, Studio UI integration, and Python compiler parity. Scope analysis is provisional; shadowing and function-local state need further validation. These require further control-flow lowering and must not be interpreted as available features.

Run smoke tests with `node js/test-fjscript.mjs`.

Next milestones: (1) robust lexical scope and SSA validation, (2) break/continue and structured return, (3) Studio tabs, worker integration, documentation, and cross-runtime conformance.

## Validation status

The compiler was syntax-checked and its AST generation smoke-checked for stateful `for`, stateful `while`, and function declarations on 2026-12-13. Full runtime and browser integration tests remain pending. The initial prototype had escaped-newline syntax errors and stale loop lowering; these were corrected in the branch. Nested loop bodies and `break`/`continue` remain unsupported.
