# FJSON/J language specification — draft 0.1

**Status:** experimental, versioned specification; not an update to FJSON core 0.3.  
**Scope:** mathematical array programming in FJSON and its human-oriented FJ@nice notation.  
**Design principle:** express the computation and its dependencies; choose execution hardware separately.

This document distinguishes **Implemented**, **Reference-only**, **Compiler subset**, and **Proposed**. A J-inspired name does *not* imply complete compatibility with the J programming language.

## 1. Three semantic layers

### 1.1 Verbs: values -> values

A verb is an ordinary FJSON function, either unary or binary (or explicitly n-ary). Functions are first-class values. Examples: `plus`, `times`, `sqrt`, `matmul@j`. A verb is not implicitly array-lifted unless its signature specifies this: `@plus` currently operates on numeric scalars, while `@matmul@j` is a reference implementation over rectangular 2D nested arrays.

**Purity contract:** an optimizer may reorder or fuse a computation only when all relevant operations are proven pure and when numerical semantics permit the transformation. FJSON's arbitrary native/host functions are *not* presumed pure.

### 1.2 Function modifiers: verbs -> verbs

An adverb receives a verb and produces a derived verb, e.g. `each@j(f)` or `insert@j(f)`. A conjunction receives two or more functions or control operands and constructs a derived verb, e.g. `atop@j(f,g)`, `fork@j(f,g,h)`, `curry@j(f,side,value)`. The distinction is semantic, not a new parser category: these are ordinary higher-order FJSON functions.

**Implemented:** `identity`, `atop`, `hook`, `fork`, `fork2`, `each`, `insert`, `curry` in the `j` namespace. Their arity and evaluation order are specified by their actual JSONL definitions and tested in `modules/j_cases.json`. `rankApply@j` is a *limited* cell application function, not yet J's full rank conjunction.

**Proposed:** general `rank` modifier, `under` (inverse-based conjugation with explicit invertibility), `power` (bounded iteration), gerunds and agenda (function-valued selection). Derived functions can be specialized by inlining when their closure and operator bindings are known and immutable.

### 1.3 Array algebra: cells, frames, tensors, contraction

Arrays are mathematically shaped values `(dtype, shape, strides, storage)`. The compiler descriptor in `compiler/array/tensor-ir.mjs` currently supports `f64`, `f32`, `i32`, rank <= 12, size <= 4 million elements and row-major defaults; it is **not yet** an FJSON runtime tensor primitive. Existing JSON arrays remain the interpreter reference representation.

**Implemented reference subset:** `tally`, `rank`, `reverse`, `take`, `drop`, `outer`, `scan`, `ravel`, `reshape`, `transpose`, `rankApply`, `inner`, `matmul`. Precise corner cases are constrained by their tests; e.g. `rank` only measures first-branch nesting, `ravel` and `transpose` primarily cover 1D/2D, and `reshape` uses cyclic source values.

**Proposed general contract:** for rank `r` and input shape `s` of rank `n`, a *cell* is a trailing subarray of rank `r`; its *frame* comprises the first `n-r` axes. Applying a pure unary function with cell rank `r` evaluates the independent cells, assembling results only when their output shapes agree. Dyadic rank requires compatible frames or an explicitly specified broadcasting rule; incompatibility must be an error. Empty arrays retain explicit dtype/shape through the tensor representation. Ragged nested arrays are rejected by the typed tensor conversion.

### 1.4 Numeric and algebraic laws

Optimization properties are **operator-specific**, not inferred from notation:

| Property | Compiler use | Caveat |
| --- | --- | --- |
| purity / no observable side effects | reorder / fuse | must be demonstrated or whitelisted |
| associativity | tree reduce / distributed reduction | FP64 addition is not strictly associative |
| commutativity | permutation | not enough by itself to permit reassociation |
| identity | parallel scan / empty reduce | explicit operator- and dtype-specific identity |
| inverse | `under` transformations | domain must be specified |
| dependence radius | stencil / halo planning | boundaries & partition topology must be explicit |

A **strict floating-point mode** must preserve reference ordering and errors; a future opt-in **fast numerical mode** may permit reassociation, but must label accuracy trade-offs. Hardware FP64 must be capability-negotiated; WebGPU is not promised to support FP64.

## 2. FJ@nice Unicode infix notation

FJ@nice already tokenizes *single-character* Unicode mathematical symbols (Sm/So), uses lexical function bindings, and supports a configurable infix precedence table. The translated FJSON AST remains the single execution semantics. There is **no implicit global Unicode numeric namespace** at this stage.

A locally defined infix is just a bound binary function:

```fjnice
let({⊕:=(a,b)->a+b}, 3⊕4)
```

This evaluates to `7`. A binary array contraction can be assigned a different operator, for example:

```fjnice
let({⊛:=(a,b)->matmul@j(a,b)},
    [[1,2],[3,4]]⊛[[5,6],[7,8]])
```

This requires importing the J library and evaluates to `[[19,22],[43,50]]`. Unicode names are user-bindable: **we do not reserve** `⊕`, `⊗`, `⊛`, `∘` etc. Operators already used by the logic dialect (`∧`, `∨`, `∈`, `≡`) should not be silently repurposed for array math.

The following *recommended* optional conventions may be adopted explicitly by a numeric library/profile:

| Symbol | Conventional meaning | Status |
| --- | --- | --- |
| `⊕` | elementwise numeric addition | proposed; scalar `+` already exists |
| `⊙` | elementwise numeric multiplication | proposed |
| `⊗` | outer product with a selected pair operator | proposed |
| `⊛` | numeric contraction / matrix multiplication | proposed |
| `∘` | composition of functions | proposed |
| `⋆` | convolution/correlation (requires kernel convention) | proposed |

Binding a symbol does **not** make its operation elementwise automatically. Such lifting belongs to the array algebra layer. Infix precedence/associativity are parsing decisions, not mathematical optimizer licenses. Complex multi-character glyph combinations and the full J tokenizer are **not** part of the current syntax.

## 3. Compiler contract

```text
FJ@nice text -> FJSON AST -> known-function/closure specialization
                                  -> shape + dtype + purity analysis
                                  -> Array IR / fusion / dependency graph
                                  -> interpreter | WASM/SIMD | WebGPU | distributed
```

Only `each` and selected rank-0 expressions are currently specialized to WASM in `compiler/wasm/j-specialize.mjs`. The interpreter remains the semantic oracle. Selection of a backend must never silently change observable behavior or mask a numerical error. Parallelism is inferred where dependencies permit it; sequential dependencies are not eliminated magically.

**Required differential testing:** reference FJSON vs optimized backend on identical values/shapes, with explicit corner cases: zero sizes, non-square arrays, rank mismatch, NaN/error policy, 1D/2D/3D cells, nonassociative reduction and operator shadowing.

## 4. Scientific acceptance tests

1. **Diffusion**: periodic and Dirichlet stencils, conservation/decay, fixed precision, one algorithm across backends.
2. **CFD**: 2D flow with validated boundary conditions, divergence norm, pressure solver and halo exchange.
3. **Molecular dynamics**: Lennard-Jones pair force, neighbor lists, force conservation, energy drift.
4. **Density-functional theory**: progressively 1D Kohn–Sham, a controlled small molecule, then periodic plane waves and SCF iteration.

The scientific computation must ultimately be written in FJSON/J; JavaScript/Python harnesses are allowed for independent references and measurements. Benchmark reports must separate compilation, warmup, steady-state runtime and data movement.

## 5. Implementation order and compatibility

1. Publish this draft and Unicode+J conformance examples without changing Core 0.3.
2. Stabilize cell/frame rank semantics, reshape, transpose and broadcasting including zero-sized axes.
3. Introduce explicit purity + algebraic law metadata, optimize known closures and generate fused Array IR.
4. Implement a regular stencil with periodic/Dirichlet boundary modes and compare with the current FJSON diffusion benchmark.
5. Connect compiled array operations to app workers and add WASM/SIMD execution; then WebGPU with feature gates.
6. Only later: partitioned tensor types, locality, collectives and Halo communication inspired by Chapel / Coarray Fortran.

Versioning: a change to this spec or J library must retain existing public tests, or document a deliberate incompatibility and migration.
