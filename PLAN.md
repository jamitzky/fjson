# FJSON Refactoring Master Plan

> **Status:** PLANNED — no refactoring work has started.
> **Created:** 2026-12-13
> **Repository:** jamitzky/fjson
> **Baseline:** main at `32b4d1976ddbe0c655e55ce503e54604e66012a4` (refresh before each PR).
> **Purpose:** Persistent, self-contained implementation roadmap and handoff document for future ChatGPT/Codex sessions. This file is the source of truth for scope, milestones, acceptance criteria, decisions, and progress.

## 0. How to resume in a new chat

Give the assistant this file and say: **"Continue the FJSON refactoring from PLAN.md. Read the current repository and PR status, check the milestone checklist, implement the next small PR, run the relevant tests, and update PLAN.md. Do not merge unless I request it."**

On resumption:
1. Fetch current `main`, open PRs, and this plan. Do **not** assume the baseline SHA is still HEAD.
2. Check the milestone checkboxes and the Progress Log below against actual commits and CI. If contradictory, trust repository evidence and correct the plan.
3. Pick the next smallest independently testable task; create a feature branch and a focused PR.
4. Preserve language semantics, offline single-file distribution, public imports, security boundaries, and all existing user features.
5. Update the checklist, measurements, decisions, and Progress Log in the same PR.
6. Never silently remove functionality or alter numerical precision; document intended changes and seek approval for breaking changes.
7. Do not mark anything DONE without evidence (PR/commit, tests, and measurements).

## 1. Goals, constraints and guiding principles

**Architecture:**
- **Small Core, Composable Modules:** small orthogonal modules instead of monoliths.
- **One Semantic Representation, Multiple Backends:** canonical FJSON AST, explicit analyses and suitable intermediate representations for Interpreter, WASM and WebGPU.
- **Functional Core, Imperative Shell:** pure transformations and reducers; side effects confined to browser, GPU, Worker, filesystem and runtime adapters.
- Prefer composition and data-driven registries over class inheritance and GoF patterns applied mechanically.
- No accidental cycles from compiler/runtime into UI; a compiler must not import code from `web/`.

**Hard invariants:**
- FJSON core remains **version 0.3**; preserve the specified semantics and existing syntax, including FJ@nice.
- Standalone `fjson-studio.html` must continue to work offline via `file://`, without Node, CDN, account, API key, server or network.
- Preserve full Studio features: upper/lower tabs, layouts, splitters, editors, file explorer, apps, examples, documentation/reference, LLM panel/inspector, DOM/HTML preview, J/PDE demos, and all currently supported backends.
- Preserve existing Python package and public JS entrypoints through compatibility shims where needed; migrate internal imports incrementally.
- Preserve capability sandboxing: normal FJSON code cannot gain host filesystem/network/process access; do not make privileged IDE commands callable from untrusted apps. Worker and main-thread validation must be equivalent.
- GPU FP32 vs WASM FP64 differences must be explicit; do not promise bitwise equality. Respect WebAssembly and WebGPU feature availability and device loss.
- Keep CI green on each PR; measure performance and distribution size against baseline before claiming improvements.

## 2. Baseline inventory and observations (2026-12-13)

| File | Approx. size | Observation |
|---|---:|---|
| `web/fjson-studio.html` | 744 kB | Generated offline distribution, not hand-edited source |
| `web/app.mjs` | 210 kB / 2,617 lines | Studio monolith; mixes UI, state, compiler dispatch, PDEs, GPU, LLM, apps |
| `compiler/wasm/tensor.mjs` | 85 kB / 1,298 lines | Mixes tensors, SafeTensors, tokenizer, sampling, WGSL, GPU, Transformer |
| `compiler/wasm/test.mjs` | 68 kB | Large combined test suite |
| `js/fjson.mjs` | 43 kB | JS interpreter; avoid risky rewrite early |
| `web/reference-catalog.mjs` | 36 kB | Candidate for registry-driven generation |
| `fjson/interpreter.py` | ~31 kB | Python interpreter; stabilize, do not casually rewrite |
| `web/tutorial.mjs` | 28 kB | Separate content from presentation |
| `web/style.css` | 28 kB | Component-level styles possible |
| `studio/help.mjs` | 27 kB | Documentation/help code |
| `compiler/wasm/compiler.mjs` | 22 kB | Separate passes and encoding |
| `studio/fjnice.mjs` | 21 kB | Language frontend should not conceptually live under IDE |

**Why the IDE grew:** Features accumulated in `web/app.mjs`, while the standalone builder embeds interpreter, FJ@nice, registry, libraries and Worker source. The Worker duplicates some runtime/validation code. The handbook itself is published separately, **not** bundled wholesale. File size and source maintainability are distinct problems. Baseline `web/app.mjs` is the primary maintainability issue; 744 kB alone is not inherently excessive for the offline full-featured app.

**Observed duplication/architecture smells:**
- `appJson()` and `compileUserApp()` duplicated verbatim in `web/app.mjs` and `web/app-worker.mjs`; `validateAppView()` repeated with variants. Extract a shared, audited app runtime/validator.
- Stencil matching/validation appears in `compiler/wasm/j-auto.mjs` (`matchLiteralHeat`) and `web/app.mjs` (`evaluateStudio`, `gpuStencilAst`). Separate shared semantic eligibility analysis from backend-specific checks.
- WASM binary encoding duplicated: `wasmU`/`wasmSection`, `matU`/`matI`/`matSection`, `unsigned`/`signed`/`section`. Extract encoder, opcodes and module builder with golden-byte tests.
- `compiler/wasm/matrix.mjs` compiles `compileWasm(0)` and parses the binary to extract a checked-arithmetic helper. Export the helper directly.
- GPU devices, pipelines, caches and buffer lifecycle managed in several places; centralize carefully with per-device lifecycle and resource limits.
- PDE definitions, AST building, WASM execution, WGSL shader, plotting and benchmarking are intertwined in `web/app.mjs`. Current 1D PDE WASM implementation calls a compiled scalar function from a JavaScript loop **per cell**; consider generating full-loop kernels.
- `compiler/wasm/j-auto.mjs` imports `web/j-library.mjs`: reverse dependency. Generate/share canonical J module from `modules/j.fjsonl`.
- `web/build-standalone.mjs` performs custom regex-based import/export rewriting and assembly; a proper bundler could improve modularity and reduce duplicate payloads.
- Registry and reference data may be partially generated already: `js/registry.mjs` from `fjson/function_registry.json`, with `js/sync-registry.mjs --check`. Preserve the existing source of truth.
- Do not equate unused-by-Studio with dead: modules may be imported dynamically, exposed as public API, used by handbook/tests/benchmarks.

## 3. Proposed logical target structure (incremental, not a big-bang move)

```text
spec/                 CORE.md, SEMANTICS.md, GRAMMAR.ebnf, MANIFEST.md
runtime/
  python/             logical home for Python implementation (preserve fjson/ package)
  javascript/         JS interpreter and module loader (preserve js/ public paths)
language/
  registry/           canonical function registry + generators
  fjnice/             parser/translator and dialect support
  dialects/
compiler/
  analysis/           binding, effect, purity, numeric/shape checks
  ir/                 semantic IR, tensor IR, kernel IR
  lowering/
  optimization/       independently testable passes
  backends/
    interpreter/
    wasm/             encoding, opcodes, instructions, module-builder, scalar, simd
    webgpu/           capabilities, device, buffers, pipelines, WGSL, kernels
compute/
  arrays/
  tensors/            shape, descriptor, arena, operations
  matrix/
  stencil/
  pde/                models, schemes, numerical tests
modules/              canonical FJSON libraries, including j.fjsonl
ai/
  safetensors/
  tokenizers/
  models/
  inference/
  quantization/
  agents/
studio/
  core/               boot, state, events, commands, sessions, layout, settings, tabs
  components/         menus, reusable UI
  editors/
  workspace/          file explorer, OPFS
  apps/               app registry, runtime, renderer
  panels/             results, info, html, llm, agent, docs
  workers/
  styles/
integrations/
  browser/
  jupyter/
examples/
benchmarks/
tests/
handbook/
docs/
tools/
dist/                 generated output (evaluate gitignore and CI expectations)
```

Dependency direction: `studio/integrations -> execution facade -> runtime/compiler -> compute/backends`. No `compiler -> studio/web` imports. Treat this as a **target architecture** and create compatibility re-exports rather than moving all paths at once. The existing `fjson/`, `js/`, `web/` and `studio/` paths can remain as adapters while migrating.

## 4. Patterns to apply, selectively

| Pattern | Intended use | Priority |
|---|---|---|
| Strategy | Interpreter/WASM/WebGPU backend selection | Very high |
| Command | Run, Save, Copy, Delete, Format, Close, Reset | Very high |
| Composite | AST, DOM, directory and view trees | Very high |
| Observer / reducer subscriptions | Studio state, tabs, settings | Very high |
| Adapter | Browser, Jupyter, Python, DOM, GPU | Very high |
| Facade | Stable execution API | Very high |
| Registry / Factory | Tab types, editor types, apps, backends | Very high |
| Visitor / pattern matching | AST analysis and lowering | High |
| Chain of Responsibility / pass pipeline | Compiler transformations | High |
| Memento | Undo/redo, session history | High |
| Flyweight | Kernel and pipeline caches | High |
| Decorator | Timing, logging, limits, diagnostics | High |
| State | Model loading, execution/cancellation | High |
| Template Method | Common compiler stages only if justified | Medium |

Prefer plain objects, pure functions and closures; avoid needless classes. **Functional Core / Imperative Shell:** `nextState = update(state,event)`, `view = renderModel(state)`. Keep GPU buffers, model weights, OPFS handles, Workers and large tensors outside immutable UI state.

**Command Registry** shared by menus, toolbar, shortcuts, context menus and trusted integrations. Privileged commands must be capability-gated. **Tab Registry** maps tab kinds to editor/view factories; new tab types must not require central `switch` edits.

## 5. Compiler architecture

```text
FJ@nice -> canonical FJSON AST <- FJSON
                  |
        binding/effect/shape analysis
                  |
       semantic IR (eligible subgraphs)
                  |
             tensor IR
                  |
             kernel IR
                  |
    pure, independently tested passes
                  |
          backend selection
           /      |       \
     Interpreter WASM    WebGPU
                 scalar/ SIMD  WGSL
```

The **interpreter is the semantic reference**. Not all FJSON expressions are compilable: reject unsupported or effectful expressions for acceleration; preserve fallback and explicit errors for forced backends. Do not accelerate shadowed/dynamically rebound operations. Preserve evaluation order, resource-step budgets, numeric overflow/error semantics and side-effect boundaries. A useful pass API is `pass: IR -> IR`; compose `constantFold -> inferShape -> deadBindingElimination -> elementwiseFusion -> memoryPlanning -> stencilSpecialization` only when validated.

**Backend contract (conceptual):**
```js
{
  capabilities,
  supports(plan, environment),
  compile(plan, options),
  execute(compiled, inputs, options),
  dispose(compiled)
}
```
A common dispatcher owns eligibility, diagnostics, fallback and benchmark metadata. Backend-specific checks remain backend-specific (e.g. GPU FP32 finite conversion). Avoid claiming a fully general JIT when only literal pure stencils are supported.

**WASM:** shared LEB128, section encoding, opcode builders, memory/layout and arithmetic helper; scalar/SIMD specializations; golden bytecode and runtime conformance. 
**WebGPU:** WGSL builder, per-device pipeline caches, buffer/readback helpers, device-loss recovery, bounded memory and cache invalidation; benchmark warm/cold compilation separately.
**Future backends (not initial scope):** WASM threads, C/C++, CUDA, SYCL, NumPy/JAX and HPC remote execution.

## 6. Tensor and AI separation

Existing `compiler/wasm/tensor.mjs` contains approximately:
- lines 1–127 SafeTensors loader
- 128–213 ByteLevel BPE tokenizer
- 214–240 SmolLM2 planning
- 241–339 sampling, chat and generation
- 340–504 WGSL generation
- 505–648 GPU tensor arena
- 649–794 GPU Transformer decoder/verification
- 795–1298 CPU/WASM tensor arena

Extract in small behavior-preserving steps:
```text
compute/tensors/
  descriptor.mjs shape.mjs arena.mjs elementwise.mjs
  reductions.mjs linear-algebra.mjs normalization.mjs attention.mjs
ai/
  safetensors/reader.mjs loader.mjs
  tokenizers/byte-bpe.mjs
  models/smollm2.mjs
  inference/decoder.mjs kv-cache.mjs generation.mjs sampling.mjs inspector.mjs
  quantization/formats.mjs quantize.mjs
compiler/backends/webgpu/
  device.mjs capabilities.mjs buffers.mjs pipeline-cache.mjs
  dispatch.mjs readback.mjs wgsl-builder.mjs kernels/
```

**Later high-value refactor:** backend-neutral Transformer graph/model description with injected tensor operations and allocator. This is higher risk than simple file extraction: preserve KV-cache semantics, RoPE, RMSNorm, SwiGLU, quantization, numerical tolerances and deterministic sampling tests.

## 7. PDE applications as an end-to-end compiler test

Move Diffusion, Burgers and KdV definitions and execution out of `web/app.mjs` into `compute/pde/`, with a UI adapter in Studio. One mathematical stencil/derivative IR should generate FJSON/J reference expressions, full-loop WASM scalar/SIMD kernels and WebGPU WGSL. Separate spatial discretization from time integration and plotting.

- Diffusion: `u_t = nu*u_xx`; periodic boundary.
- Burgers: `u_t + alpha*u*u_x = nu*u_xx`.
- KdV: `u_t + c*u_x + alpha*u*u_x + beta*u_xxx = 0`.
- Preserve current discretizations during refactor. The present centered differences + explicit Euler KdV discretization does **not** have a general stability guarantee; improvements to schemes/integrators are a separate numerics task requiring independent tests and explicit approval.
- Test 1D/2D shapes, boundaries, CFL/stability checks, known solutions/convergence, error tolerances, backend parity, and warm/cold timing.
- Target full-loop WASM kernels to avoid JS-to-WASM call overhead per cell.
- Future use: wave, Schrödinger, Navier–Stokes and distributed halo exchange.

## 8. Build and packaging

Replace regex-based `web/build-standalone.mjs` import/export rewriting with a proven ES-module bundler (compare esbuild vs Rollup), **without losing offline single-file support**. Include Worker code in the offline bundle with one canonical app runtime implementation, enforce no network dependencies and run `file://` Chromium smoke tests. Benchmark bundle size, parse/startup time, Worker startup and runtime performance.

Possible editions, **not all required in phase 1**:
- Core: interpreter + modules
- Studio Lite: editor without large AI features
- Studio Full: all offline features in one HTML
- Studio Web: optional lazy-loaded modules
- Studio Jupyter: reused components through adapter

Generated `web/fjson-studio.html` must never be edited manually. Decide whether it remains tracked or is built only by CI based on existing publication/test contracts.

## 9. Dead-code and duplication audit

Add reproducible reports using tools such as **Knip** (unused JS exports/files), **jscpd** (duplication), **dependency-cruiser or Madge** (cycles and forbidden dependencies), **ESLint** (unused JS), **Ruff and Vulture** (Python), plus test coverage and build analysis. Check false positives from dynamic FJSON registries, Worker code, generated libraries, standalone HTML, public APIs and handbook references. Generate candidate reports; **do not auto-delete** code without ownership, reachability and regression evidence.

Potentially consolidatable:
1. WASM encoders and checked arithmetic helper.
2. App JSON sanitizer, compiler and view validator shared by main thread and Worker.
3. Literal J heat-stencil matching and eligibility checks.
4. GPU device/pipeline/buffer management.
5. PDE formulas expressed separately in AST and WGSL.
6. J module generated JS snapshot vs `modules/j.fjsonl`.
7. Registry/reference/catalog data, only after identifying canonical source of truth.
8. Tests split by subsystem, keeping the same coverage.

## 10. Milestones / PR sequence

Each checkbox means **merged + CI passed + plan updated**. Use small independent PRs, preserve behavior and record any measured regressions.

- [ ] **M0 / PR 1 — Baseline and metrics.** Add dependency graph, file/LOC/bundle-size report, duplication/dead-code candidate report, runtime/benchmark baselines. Deliverables: committed scripts + documented baseline + CI check; no deletion.
- [ ] **M1 / PR 2 — Shared WASM binary encoder.** Extract unsigned/signed LEB128, sections, opcode helpers, checked arithmetic helper; remove `compileWasm(0)` helper extraction. Deliverables: golden-byte tests and WASM conformance; no API changes.
- [ ] **M2 / PR 3 — Shared app runtime and validator.** Consolidate `appJson`, `compileUserApp`, `validateAppView`; ensure identical behavior main thread/Worker, sandbox and malformed-tree tests.
- [ ] **M3 / PR 4 — Modern standalone bundling.** Replace regex assembler; preserve offline single HTML and Worker; compare size/startup; run Chromium `file://` tests.
- [ ] **M4 / PR 5 — Studio command and tab registries.** Introduce command dispatch and tab/view factories; capability-gate host commands; regression-test keyboard/menu/context actions.
- [ ] **M5 / PR 6 — Extract Studio layout, settings and file explorer.** Move UI subsystems behind narrow interfaces; preserve upper/lower pane counts, splitters, persistence, file operations and accessibility.
- [ ] **M6 / PR 7 — Extract PDE Labs.** Separate equation definitions, AST generation, backends, benchmarks and plotting; preserve existing results and demos.
- [ ] **M7 / PR 8 — Shared J analysis + backend dispatcher.** One safe semantic matcher, binding/effect checks, step accounting and explicit fallback reasons; differential tests.
- [ ] **M8 / PR 9 — Shared WebGPU infrastructure.** Device lifecycle, pipeline caches, buffers, readback and WGSL utilities; device-loss, cache, memory-limit tests.
- [ ] **M9 / PR 10 — Split tensor, tokenizer and LLM code.** Small extractions with compatibility exports; retain generation behavior and inspection UI.
- [ ] **M10 / PR 11 — Extend tensor/kernel IR.** Typed shapes, layouts, boundaries, effects, numerical precision and kernel plans; versioned schema and validation.
- [ ] **M11 / PR 12 — Functional optimization pipeline.** Pure passes with proofs-by-test, negative/fallback cases, fusion and specialization; benchmark performance.
- [ ] **M12 / PR 13 — Shared Transformer model/decoder.** Reuse model description across CPU/WASM/GPU; verify logits, sampling, KV caches and tolerances.
- [ ] **M13 / PR 14 — Directory/public API migration + Jupyter readiness.** Introduce target layout incrementally, re-exports, import-boundary tests and reusable adapters; no breaking paths without explicit decision.
- [ ] **M14 / PR 15 — Remove proven dead code, finalize docs.** Delete only verified unreachable code, refresh handbook, reference, architecture diagram and migration guide.

**Priority:** Start M0–M3 first (low risk/high payoff), then M4–M9, then the higher-risk IR/decoder work. PR numbers are **sequence labels**, not actual GitHub PR numbers.

## 11. Acceptance criteria and quality gates

**Every PR:**
- CI green (Node interpreter, FJ@nice, WASM, J, GPU tests where adapter exists, Python tests, handbook, offline Chromium, single-file contract).
- No regressions in public API or app security; no unreviewed privilege escalation.
- Tests for changed modules, deterministic fallback, invalid inputs, resource budgets.
- Baseline comparison for bundle size/startup and relevant performance tests.
- Update this plan with PR URL, merge SHA, tests and status.

**Project targets (aspirational, not yet measured):**

| Metric | Baseline | Target |
|---|---|---|
| `web/app.mjs` | 2,617 lines | 100–250-line bootstrap |
| `compiler/wasm/tensor.mjs` | 1,298 lines | Small domain-specific modules |
| Backend selection | Multiple sites | One dispatcher |
| WASM encoder | Multiple copies | One shared library |
| App validation | Duplicated | One audited implementation |
| PDE formula representation | Duplicated AST/WGSL | One shared IR |
| Core language | v0.3 | v0.3 unchanged |
| Offline Full Studio | Works | Works, complete features |
| Numerical behavior | Current reference | Correct within documented tolerances |
| Performance | To be measured M0 | No unexplained regression |

For GPU tests, adapter unavailability should be explicitly reported; passing by skipping is not proof of GPU correctness. Measure interpreter, WASM scalar/SIMD and WebGPU separately, with warm/cold runs, different grid sizes and precision tolerances.

## 12. Future research, not a blocker

Partial self-hosting: implement pure FJSON-AST optimization passes **in FJSON/FJ@nice itself**, using compositional pipelines such as `ast | analyze | constantFold | inferShape | fuseMaps | specialize | lower`. Keep trusted verification, code generation, capability checks and resource limits in the host until validated. Explore remote HPC execution and more compiler backends only after stable IR/dispatcher.

## 13. Progress Log

| Date | Milestone | PR / commit | Tests / evidence | Result |
|---|---|---|---|---|
| 2026-12-13 | Planning | Baseline `32b4d197` | Repository tree and key source files inspected; no full benchmark/dead-code tool run | Plan created; implementation not started |

## 14. Decisions to record as work proceeds

- [ ] Bundler choice (esbuild vs Rollup), with offline Worker proof.
- [ ] Whether to retain generated `web/fjson-studio.html` in Git.
- [ ] Exact IR schemas and compatibility/versioning policy.
- [ ] Which existing paths remain public compatibility entrypoints.
- [ ] GPU cache ownership, device-loss policy and memory budgets.
- [ ] Precision/error tolerance policy for cross-backend numerical tests.
- [ ] Whether optional Lite/Web editions are worth maintenance overhead.
- [ ] Whether and when to undertake partial self-hosting.

**Reminder:** This plan describes proposed work, not completed implementation. Always re-inspect current code before editing; milestones may be reprioritized based on actual test results and dependencies.
