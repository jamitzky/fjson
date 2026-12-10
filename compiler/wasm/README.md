# FJ@ WebAssembly compiler (experimental)

Compiles a deliberately small numeric subset of Core 0.3 directly to a WASM binary, without Binaryen, WABT, network, imports or memory. No language changes.

```js
import {compileWasm, instantiateWasm} from './compiler.mjs';
const code = compileWasm(['@function',['@x','@y'],['@plus',['@times','@x','@x'],['@times','@y','@y']]]);
console.log(code.wat);
console.log(instantiateWasm(code).run(3,4)); // 25
```

Supported: f64 literals and parameters, sequential numeric let bindings, arithmetic + - * /, min/max, negate/abs/sqrt/floor/ceil/trunc, numeric comparisons, boolean constants and lazy if with equal branch types. Numeric intermediate results are checked for finite and safe-integer bounds. WASM traps on invalid arithmetic; the hybrid Studio runner replays pure expressions in the reference interpreter to recover precise errors. A compiled function exported directly assumes the standard operator meanings, not a mutable FJSON environment.

Not yet supported: arrays, maps, loops, recursion, dynamic closures, pow, generic values, effects, SIMD. Studio hybrid execution guards operator identity and conservatively checks maximum reference step/depth cost before execution. Unsupported programs fall back unchanged. The step count shown for compiled programs is an upper bound (both branches are counted). A standalone WASM module does not enforce the FJSON interpreter's dynamic resource policy; the generated code is bounded and loop-free. No performance claim until measured.

Run tests: `node compiler/wasm/test.mjs`.
