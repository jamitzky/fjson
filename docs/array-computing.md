# FJSON Array Computing — first implementation notes

See [FJSON/J Language Specification](./fjson-j-language-spec.md) for normative distinctions among verbs, function modifiers, array algebra and Unicode infix conventions.

This is an experimental **standard-library/compiler layer**, not a change to FJSON core 0.3.

## J reference library

Import the J namespace with `["@import","j"]` (or use `@<name>@j` in the imported namespace). Functions added in this phase:

| Name | Signature | Semantics |
| --- | --- | --- |
| `tally` | `(xs)` | Number of top-level items |
| `rank` | `(xs)` | Nesting depth of a regular array (empty array: rank 1) |
| `reverse` | `(xs)` | Reverse first axis |
| `take` | `(n,xs)` | First `clamp(n,0,length)` elements |
| `drop` | `(n,xs)` | Remove first `clamp(n,0,length)` elements |
| `outer` | `(f,xs,ys)` | Nested `f(x,y)` for each Cartesian pair |
| `scan` | `(f,xs)` | Left-to-right inclusive prefixes (empty input: empty output) |

`scan` has the mathematically correct reference semantics but is **quadratic**, since it computes each prefix independently. This is intentionally a correctness baseline for parallel prefix generation.

The `rank` reference function computes nesting depth assuming regular arrays; it does not yet reject ragged nesting. Rectangularity is checked by the tensor IR.

This initial library does **not** implement all of J: negative `take`/`drop` counts, fills, ranks of verbs, and boxed arrays deliberately await precise specifications.

Example:

```json
["@outer@j","@times",[1,2,3],[4,5]]
```

returns `[[4,5],[8,10],[12,15]]`.

## Typed tensor IR

The separate ES module `compiler/array/tensor-ir.mjs` exposes:

- `inferShape`, `tensorSize`, `tensorStrides`
- `tensorFromNested` and `makeTensor` for explicitly typed `f64`, `f32`, `i32` arrays
- `tensorTranspose` (view), `tensorContiguous` (materialization) and `tensorReshape`
- `broadcastShape` with NumPy-style trailing-dimension broadcasting
- `arrayPlan` for descriptive `map`, `outer`, `reduce`, `scan`, `stencil` metadata

Descriptors preserve storage and strides; they are shallow-frozen but their underlying typed storage can still be mutated by clients. **They are not yet a safe FJSON runtime value, a distributed array, or an executable compilation result.** Maximum element count is 4 million; rank at most 12. Scalar shape is `[]` and has one element.

## Intended compilation model

```text
pure J array AST -> semantic validation / shape inference -> typed Array IR
                      -> fusion -> WASM SIMD / WebGPU / later distributed backend
```

An `arrayPlan` entry documents *potential* parallelism, not proven GPU execution. A nonassociative `reduce` cannot be transparently reordered. No distributed memory or GPU support is claimed in this stage.

## Next implementation milestones

1. Test matrix for `reshape`, `ravel`, `rankApply`, `inner`, explicit `stencil` boundary conditions.
2. J-function specialization / closure inlining into numeric compiler IR.
3. Interpreter-versus-WASM numerical conformance, including NaN policy and deterministic reductions.
4. Dense tensor buffer views in the worker protocol and zero-copy transfers.
5. WebGPU kernels with explicit FP32/FP64 capability negotiation.

## Reference 2D stencil and diffusion (implemented)

The J namespace now provides the **pure FJSON** functions:

- `stencil2d@j(grid,width,height,mode,fill)` — five-point discrete Laplacian on a flattened row-major 2D grid.
- `heatStep2d@j(grid,width,height,alpha,mode,fill)` — forward-Euler explicit diffusion `u + alpha * Laplacian(u)`.

`mode` is `"periodic"` (wraparound) or `"dirichlet"` (constant exterior **ghost-cell** values); `fill` is the ghost-cell value. This does **not** forcibly clamp boundary cells in the evolved state. Width and height must each be >= 3, input length must equal width times height, and explicit stability for unit-spacing 2D diffusion requires `0 < alpha <= 0.25`. These preconditions are checked by the JavaScript Tensor-IR reference; the pure FJSON versions currently trust the calling application, so do not feed arbitrary dimensions, modes or alpha values.

See `benchmarks/diffusion-j.fjsonl` for executable scientific application code authored entirely in FJSON/J. The separate `compiler/array/stencil.mjs` reference kernel accepts FP64 tensors (including transpose views), checks arguments, and emits `stencilPlan2d` metadata including radius-one halo, boundary type and independent-cell dependencies.

**Important:** this milestone is a reference implementation only. There is no fused stencil code generation, GPU launch, MPI exchange or automatic backend selection. Differential conformance compares FJSON/J, Typed Tensor IR and an independent scalar JavaScript implementation, with both boundary conditions and rectangular grids.

## Experimental automatic J stencil dispatcher

`compiler/wasm/j-auto.mjs` now exports `createJArrayExecutor({minCells=64,cacheSize=8,maxSteps=2_000_000})`. This is an **opt-in execution API**; the normal FJSON evaluator and Studio execution selector have not been replaced.

```js
import { createJArrayExecutor } from './compiler/wasm/j-auto.mjs';
const execute = createJArrayExecutor({minCells:64});
const ast = ['@heatStep2d@j', ['@quote', Array(144).fill(1)], 12, 12, .1, 'periodic', 0];
const result = execute.execute(ast); // {value,backend,compileMs,runMs,cacheHit,...}
```

The dispatcher specializes only an *exact* root `heatStep2d@j` AST whose grid is a quoted, rectangular-compatible flat numeric array and all parameters are finite literals. The kernel supports 3×3 up to 1 million cells. Nonliteral expressions, dynamic function definitions, operator shadowing and unsupported tensor shapes fall back to a **fresh standalone interpreter** in `auto` mode (or reject in forced `wasm` mode). A small-array threshold avoids unnecessary compilation. Shape and boundary mode key a bounded LRU cache; repeated calls reuse the compiled WASM memory.

The interpreter fallback uses the library in an isolated fresh session; this is **not** yet a semantics-preserving plug-in for an arbitrary existing interpreter with shared globals. No claim is made for dynamic Studio user sessions or automatic WebGPU selection.

`node benchmarks/diffusion-j-auto.mjs 24 5` measures the same FJSON/J AST with interpreter and opt-in automatic dispatcher, reporting compilation separately from execution and numerical deviation.
