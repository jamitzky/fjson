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

**Not yet supported:** `function` declarations, block statements, `return`, `let`/assignment, `if` statements, `for`, `while`, `break`, `continue`, `try/catch`, quote/core escape hatches, Studio UI integration, and Python compiler parity. These require control-flow lowering and must not be interpreted as available features.

Run smoke tests with `node js/test-fjscript.mjs`.

Next milestones: (1) functions and lexical blocks, (2) mutable-local SSA lowering, (3) recursive for/while with break/continue, (4) Studio tabs, worker integration, documentation, and cross-runtime conformance.
