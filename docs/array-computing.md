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
