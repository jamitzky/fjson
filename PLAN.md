# FJSON Refactoring Master Plan

> **Status:** IN PROGRESS — Studio baseline PR #69 (draft); no functional refactor or verified complete regression baseline yet.
> **Created:** 2026-12-13
> **Repository:** jamitzky/fjson
> **Historical planning baseline:** `32b4d1976ddbe0c655e55ce503e54604e66012a4`. **Studio M1 branch base:** `f10cd2c950a966f1b3b54add34b5add00fa2b1ac` (main after FJScript PR #68). Refresh main before each subsequent PR.
> **Purpose:** Persistent, self-contained implementation roadmap and handoff document for future ChatGPT/Codex sessions. This file is the source of truth for scope, milestones, acceptance criteria, decisions, and progress.

## 0. How to resume in a new chat

Give the assistant this file and say: **"Continue the FJSON refactoring from PLAN.md. Read the current repository and PR status, check the milestone checklist, implement the next small PR, run the relevant tests, and update PLAN.md. Do not merge unless I request it."**

On resumption:
1. Fetch current `main`, open PRs, and this plan. Do **not** assume the baseline SHA is still HEAD.
2. Check the milestone checkboxes and the Progress Log below against actual commits and CI. If contradictory, trust repository evidence and correct the plan.
3. Follow the reconciled Studio-first sequence in §10. Finish the current small draft PR before opening overlapping extraction PRs; create a feature branch from current main for the next milestone.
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

## 10. Reconciled roadmap: Studio-first, then compiler/AI internals

**Single source of truth:** This `PLAN.md` governs priority and completion. `docs/studio-refactor-m1.md` is the detailed Studio M1 architecture/coverage register, not a competing roadmap. The original 2026-12-13 M0–M14 list has been superseded by this ordering; its technical work is retained below, not silently dropped.

**Version rule:** A checked box means **merged + required CI passed + evidence/measurements recorded here**. A draft PR, committed documentation, or tests merely listed in a matrix are **not** completion. The identifiers `S1`–`S6` are Studio milestones; `C1`–`C7` are later compiler/AI milestones. PRs are small and focused; milestone numbers are not GitHub PR numbers.

### Phase A — Studio platform (priority now)

| Milestone | Scope and order | Primary deliverable | Status |
|---|---|---|---|
| **S1** | Architecture, dependency/LOC/bundle inventory, deterministic baseline, regression tests for *all three* frontends, worker, workspace, upper/lower layouts, standalone/browser parity, security | Reproducible architecture + test baseline with green offline Chromium CI | **DONE: PR #69 merged, CI passed** |
| **S2** | Common language registry/API: FJSON, FJ@nice, FJScript. Shared compilation, diagnostics and formatting entrypoints consumed by editor, shell, apps and worker, with no host capability leak | `studio/languages.mjs`, cross-frontend and offline/worker parity tests | **DONE: PR #70 merged, CI passed** |
| **S3** | Extract Studio shell incrementally: state/tabs/commands, then layout/editor/results, then services (file explorer, workspace, persistence, workers). Separate commands from untrusted app calls; each extraction ships tests | Small `web/app.mjs` bootstrap + narrow modules in `web/studio/` and `web/services/` | **S3a complete (#71–#73); S3b UI through #81 merged; S3c Workspace #82–#84, preferences #85, Worker #86 and opt-in Recovery #87 merged; S3 gate review next** |
| **S4** | Shared execution facade, capability registry, JS reference interpreter, specialized WASM/WebGPU/J backends; explicit feature eligibility, errors, resource limits and fallback. Keep LLM GPU specializations separate where appropriate | `execute(ast,{backend:'auto',fallback:'js'})` **conceptual contract**, verified fallback/precision tests | Planned |
| **S5** | Feature lifecycle/registries for Apps, J/PDE labs, plotting, LLM panel/inspector; retain existing Apps semantics, sandbox boundaries, and CPU/GPU behavior | Feature `activate(context)`/`dispose()` contract, adapters + tests | Planned |
| **S6** | Stabilize modular build, ensure standalone HTML+Worker from `file://` offline, remove only proven duplicated/dead code; update docs and benchmark before/after | Both modular Studio and full standalone distribution, matching behavior and CI green | Planned |

**Small PR implementation order (each separately testable):**

1. **S1a / PR #69 (merged):** architecture/metrics source inventory and regression baseline; verified by Actions runs #49325842198 and #49326364549; squash-merged as `278a3497`.
2. **S1b:** not needed for S1 acceptance. Cross-edition corner-case coverage can be incrementally extended alongside each future change.
3. **S2a:** pure language registry with translations, formats and diagnostics; **S2b:** migrate editor/shell/worker/apps callers, ensuring FJScript and FJ@nice parity. **Migrate standalone in same PR as each imported module** or establish equivalent bundling support first.
4. **S3a:** state + tabs + secure command registry; **S3b:** layout/editor/results; **S3c:** workspace/file/persistence/worker services.
5. **S4a:** capability model + semantic eligibility + explicit fallback; **S4b:** migrate existing J/PDE/WASM/WebGPU dispatch sites, preserving numeric results.
6. **S5a:** minimal feature registry/activation; **S5b:** migrate Apps/J/PDE; **S5c:** migrate LLM/Inspector/plotting with deterministic CPU checks and optional GPU checks.
7. **S6a:** replace brittle standalone regex assembler using a validated bundler **when needed for module extraction** (may be brought forward between S1/S2/S3 as a prerequisite); **S6b:** audit/cleanup/docs/final end-to-end parity. The single HTML requirement applies at **every PR**, not just S6.

**Critical dependency correction:** the old roadmap prioritized standalone bundling ahead of Studio modules. This is compatible with the six-milestone concept **only if** new module imports never land without the standalone build working. If the current assembler cannot support a registry/module extraction safely, execute the smallest `S6a` prerequisite PR **before** that extraction. No intermediate broken standalone commit may be merged.

**Target dependency direction:**

```text
UI components + feature plugins  ---> trusted Studio services
                 |                           |
                 +----> language registry <--+
                             |
                     canonical FJSON AST (Core 0.3)
                             |
              execution facade / capability checks
                             |
                 JS reference / WASM / WebGPU
```

Studio services supply browser capabilities explicitly. Frontends compile only and do not call host APIs. Backend capability detection is conservative; forced unsupported backends fail explicitly; `auto` may fall back to JS with a reason; GPU/CPU floating-point equality is by documented tolerance, not bit-identical.

### Phase B — Compiler, numeric runtime, tensor and AI engineering

These are **retained from the original M1–M14 roadmap** but **do not block the Studio-first platform refactor**, except where a necessary prerequisite is explicitly identified and tested. Execute as separate small PRs after S1–S6 (or earlier only for proven dependency/safety reasons).

- [ ] **C1 — Shared WASM encoder:** unsigned/signed LEB128, binary sections, opcode helpers, checked arithmetic helper; golden bytes and conformance. *(Former M1.)*
- [ ] **C2 — Shared app runtime/validator:** deduplicate `appJson`, `compileUserApp`, `validateAppView` for main/Worker; malformed-tree and sandbox tests. *(Former M2; move forward into S3/S5 if required for secure Worker parity.)*
- [ ] **C3 — PDE/J canonical semantics:** shared stencil eligibility, mathematical PDE definitions and numeric differential testing; keep scheme improvements separately approved. *(Former M6/M7.)*
- [ ] **C4 — WebGPU infrastructure:** per-device lifecycle/caches/buffers/WGSL; device loss, resource/precision limits. *(Former M8.)*
- [ ] **C5 — Tensor/LLM internals:** split tokenizer, SafeTensors, GPU/CPU tensor model, decoder and KV cache with compatibility exports. *(Former M9/M12.)*
- [ ] **C6 — Semantic/tensor/kernel IR + pure optimization passes:** typed shape/effect analysis, safe lowering, fusion/specialization, differential and performance tests. *(Former M10/M11.)*
- [ ] **C7 — Public API migration and Jupyter readiness:** stable re-exports/adapters, import boundary tests; final dead-code review/documentation after parity. *(Former M13/M14; basic Studio cleanup is already S6.)*

### Explicit sequencing with other FJSON work

- **FJScript compiler design and PR #68:** completed/merged before this roadmap; frontend must remain supported throughout refactoring.
- **Studio refactoring S1–S6:** active next priority.
- **fjR (R-to-FJSON compiler inspired by ROMP):** **deferred until the Studio's frontend API and architecture stabilize**. A separate `fjR` plan/milestones may be maintained, but no fjR implementation is introduced by this refactor. fjR must compile to the same FJSON AST and be registered through S2's language interface.
- **Jupyter extension:** reuse Studio modules/adapters when ready; not a prerequisite for S1–S6.

**Non-goals:** no rewrite, React/Vue migration, Core 0.3 changes, unmeasured optimization, new filesystem/network privileges, removal of Apps/J/LLM/DOM functionality, or treating WASM/WebGPU as universally capable backends.

## 11. Acceptance criteria and quality gates

**Every PR:**
- **Mandatory About review:** inspect `web/index.html` Help → About, Studio version/date, latest release notes and links; update if affected or stale. FJSON Core stays frozen at **0.3**; Studio versions are independent. If the change is internal-only and no visible change is warranted, record "About reviewed; no user-visible release changes" in PR notes and this plan. Build and test offline output from the editable HTML source. Read `AGENTS.md` and `.agents/skills/fjson-studio-about/SKILL.md` for the detailed checklist.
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

## FJScript example fix — included in Studio 0.5.1 release candidate (2026-12-16)

- [x] **FJScript default example:** In `web/app.mjs`, `addTab()` currently initializes a script tab with `for (i in range(10)) { ... }`. Change it to **`for (i of range(10)) { ... }`** in the **next Studio update**, matching the intended iteration syntax. Audit any other FJScript example snippets that use `in range(...)`, verify interpreter/compiler behavior, and add an automated regression test that executes the default FJScript example through `translateScript`. Preserve Core **0.3**.
- **Implemented on release branch:** fixed the default example in `web/app.mjs`, pinned its syntax and `285` result in `js/test-fjscript.mjs`, and included the correction in **Help → About** 0.5.1. Completed: PR CI, squash merge and Studio-only release workflow passed; `studio-v0.5.1` is published with offline HTML, license and checksums. The Python package version and Core **0.3** are unchanged.

## 13. Progress Log

| Date | Milestone | PR / commit | Tests / evidence | Result |
|---|---|---|---|---|
| 2026-12-13 | Planning | Baseline `32b4d197` | Repository tree and key source files inspected; no full benchmark/dead-code tool run | Original broad roadmap created |
| 2026-12-14 | S1 / Studio baseline | [Merged PR #69](https://github.com/jamitzky/fjson/pull/69), branch `refactor/studio-m1-baseline` | Baseline: 59 files, 1,629,124 source bytes, 21,159 lines, 125 internal static edges; app 211,096 B / 2,628 lines, standalone 778,212 B. Three-language modular/standalone browser parity, worker-backed Lorenz/restart parity, OPFS copy/paste/delete regression added. Corrected inventory false positives and literal newline syntax error seen in [CI #49306208397](https://github.com/jamitzky/fjson/actions/runs/49306208397). | **DONE**: successful [run 49325842198](https://github.com/jamitzky/fjson/actions/runs/49325842198); squash merged `278a3497` |

| 2026-12-14 | S2 / Language API | [Merged PR #70](https://github.com/jamitzky/fjson/pull/70), squash `a4a2be4` | Pure `studio/languages.mjs`, Studio and Worker integration, offline standalone, CI run [49342520177](https://github.com/jamitzky/fjson/actions/runs/49342520177) passed. Core 0.3 unchanged. | **DONE** | 

| 2026-12-14 | S3a / tab model | [Merged PR #71](https://github.com/jamitzky/fjson/pull/71), squash `1f98a17` | Pure `studio/tab-model.mjs` for tab types, pane capacity and data bindings, standalone parity; [CI #49343300082](https://github.com/jamitzky/fjson/actions/runs/49343300082) passed. | **DONE** | 

| 2026-12-14 | S3a / tab lifecycle | [Merged PR #72](https://github.com/jamitzky/fjson/pull/72), squash `9fc3a2b` | Pure `studio/tab-lifecycle.mjs` for focus/recency, visible-pane selection, close policy and drag/reorder, wired into UI and offline single-file builder; [CI #49353571412](https://github.com/jamitzky/fjson/actions/runs/49353571412) passed. DOM/Worker disposal remains in trusted UI. | **DONE** | 

| 2026-12-14 | S3a / trusted command registry | [Merged PR #73](https://github.com/jamitzky/fjson/pull/73), squash `06f4985` | Closure-private `studio/commands.mjs`; migrated toolbar, tab-creation, workspace-save and clear-output commands; immutable registry interface and restricted DOM event binding. Standalone embedding and new deterministic tests, full [CI #49363384549](https://github.com/jamitzky/fjson/actions/runs/49363384549) passed. | **DONE** | 

| 2026-12-14 | S3b / layout geometry | [Merged PR #74](https://github.com/jamitzky/fjson/pull/74), squash `7520cab` | Extracted lower tab window selection, upper pane CSS geometry, pair resize limits and upper/lower count normalization to pure `studio/layout-model.mjs`. Existing DOM splitters and persistence stay in Studio. Added Node tests and standalone parity; [CI #49368190994](https://github.com/jamitzky/fjson/actions/runs/49368190994) passed after correcting a test expectation for the 140px minimum pane width. | **DONE (S3b layout-model slice); full S3b still open** | 

| 2026-12-14 | S3b / splitter controller | [Merged PR #75](https://github.com/jamitzky/fjson/pull/75), squash `99b0d98` | Pointer/keyboard ARIA splitter and stable DOM lifecycle in `studio/layout-controller.mjs`, callback injection, standalone embedding and [CI #49371698013](https://github.com/jamitzky/fjson/actions/runs/49371698013) passed. | **DONE (partial S3b)** |\n\n| 2026-12-14 | S3b / lower pane controller | [Merged PR #76](https://github.com/jamitzky/fjson/pull/76), squash `1fb3f57` | Extracted lower Results/Info/HTML selection, keyboard navigation and drag ordering into `studio/lower-pane-controller.mjs`, including standalone embedding and deterministic DOM tests. [CI #49391582808](https://github.com/jamitzky/fjson/actions/runs/49391582808) passed (Node, Chromium offline, modular parity). Core 0.3 unchanged. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3b / Results output controller | [Merged PR #77](https://github.com/jamitzky/fjson/pull/77), squash `8237a54` | Extracted append/error/clear Results rendering and entry counts into `studio/results-controller.mjs`, preserving text-only output and standalone parity. Node tests and [CI #49497646666](https://github.com/jamitzky/fjson/actions/runs/49497646666) passed. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3b / Editor refresh | [Merged PR #78](https://github.com/jamitzky/fjson/pull/78), squash `fc1cfd8` | Extracted editor line/cursor counter and highlight/scroll synchronization to `studio/editor-controller.mjs`, with colorizer/active-tab checks injected. Standalone inlining and Node tests; [CI #49498161442](https://github.com/jamitzky/fjson/actions/runs/49498161442) passed. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3b / Definitions view | [Merged PR #79](https://github.com/jamitzky/fjson/pull/79), squash `19a0022` | Sorted bindings, safe capped previews and text-only Definitions DOM in `studio/definitions-controller.mjs`; builtin state remains in host, standalone included; [CI #49501810997](https://github.com/jamitzky/fjson/actions/runs/49501810997) passed after test expectation fix for 158-character preview. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3b / source editor | [Merged PR #80](https://github.com/jamitzky/fjson/pull/80), squash `8061391` | Moved textarea/highlight DOM creation, input events, shortcuts and FJ@nice backslash completion into trusted `studio/source-editor.mjs`; callback injection, standalone inlining and fake-DOM Node tests; [CI #49502420362](https://github.com/jamitzky/fjson/actions/runs/49502420362) passed. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3b / tab view composition | [Merged PR #81](https://github.com/jamitzky/fjson/pull/81), squash `09b5c4b` | Extracted tab outer shell and trusted feature dispatch to `studio/view-shell.mjs`; Help/Reference DOM and events to `studio/help-tab-view.mjs`; feature-specific host callbacks remain injected. Standalone inlining and fake-DOM tests; [CI #49529553739](https://github.com/jamitzky/fjson/actions/runs/49529553739) passed. | **DONE (partial S3b)** |\n\n| 2026-12-15 | S3c / OPFS Workspace service | [Merged PR #82](https://github.com/jamitzky/fjson/pull/82), squash `93c67c7` | Workspace path validation, OPFS list/read/write/mkdir/delete, 64 KiB limits and optimistic-write protection moved to `studio/workspace-service.mjs`; injected browser directory access, standalone build, in-memory OPFS tests. [CI #49539132280](https://github.com/jamitzky/fjson/actions/runs/49539132280) passed including Chromium offline parity. | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3c / File Explorer UI | [Merged PR #83](https://github.com/jamitzky/fjson/pull/83), squash `477848b` | Extracted Workspace tree, search, folder navigation, Copy/Paste, Download, Delete, Upload and file creation into trusted `studio/workspace-explorer.mjs`; injected OPFS and host callbacks, standalone inlining, fake DOM tests; [CI #49596542900](https://github.com/jamitzky/fjson/actions/runs/49596542900) passed (Node, Chromium offline, modular parity). | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3c / Workspace document handling | [Merged PR #84](https://github.com/jamitzky/fjson/pull/84), squash `fb72e6b` | `studio/workspace-documents.mjs` centralizes .fjson/.fjnice/.fjdata/.fjapp classification, parsing/validation, serialization and editor tab association, preserving injected host callbacks. Fixed extensionless Workspace New file path. Standalone inlining and new codec/Explorer regression tests; [CI #49601193619](https://github.com/jamitzky/fjson/actions/runs/49601193619) passed (Node, Chromium offline, modular parity). | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3c / preferences persistence | [Merged PR #85](https://github.com/jamitzky/fjson/pull/85), squash `e219b4b` | Versioned `studio/settings-persistence.mjs` now stores theme, upper/lower pane counts, font size, formatting width and splitter ratios; safely migrates legacy theme and handles corrupted/blocked storage. Does not store source buffers, open tabs or API keys. Standalone parity and [CI #49614951798](https://github.com/jamitzky/fjson/actions/runs/49614951798) passed. | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3c / App Worker transport | [Merged PR #86](https://github.com/jamitzky/fjson/pull/86), squash `a138b12` | Extracted App Worker creation (modular/inline offline), request ID sequencing, 10s timeout, stale/malformed responses, stop/restart/dispose and worker failures into `studio/app-worker-transport.mjs`. Trusted host injects factory/UI callbacks; no-Worker fallback preserved. Fake Worker regressions and standalone parity passed [CI #49618971701](https://github.com/jamitzky/fjson/actions/runs/49618971701). | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3c / opt-in Session Recovery | [Merged PR #87](https://github.com/jamitzky/fjson/pull/87), squash `8ef99b4` | Explicit Save, Restore and Delete controls in Settings, versioned bounded `studio/session-recovery.mjs`; only code/data content after deliberate Save, and restore as unsaved copies without Workspace linkage. Tests for malformed snapshots, storage errors, limits and privacy; source HTML and offline builder updated. [CI #49622998817](https://github.com/jamitzky/fjson/actions/runs/49622998817) passed after updating Node fake-DOM and HTML source. | **DONE (partial S3c)** |\n\n| 2026-12-15 | S3b/S5 / App Manager view | [Merged PR #88](https://github.com/jamitzky/fjson/pull/88), squash `95fd64f` | Extracted installed App Manager DOM, Open/Edit/Export and removal-confirm/error UI into `studio/app-manager-view.mjs`, with registry/OPFS/download actions injected from trusted host. Standalone and fake-DOM tests; [CI #49626218957](https://github.com/jamitzky/fjson/actions/runs/49626218957) successful including Chromium after extended run. | **DONE (partial S3b/S5)** |

| 2026-12-15 | S3b/S5 / J-PDE controls | [Merged PR #89](https://github.com/jamitzky/fjson/pull/89), squash `b5140c4` | Extracted 1D Diffusion, Burgers and KdV controls, backend selector, and stability/CFL parameter checks into `studio/j-pde-controls.mjs`; numerical interpreter/WASM/WebGPU runners remain trusted host. Fake-DOM tests and standalone parity; [CI #49630436626](https://github.com/jamitzky/fjson/actions/runs/49630436626) passed after injected-definition syntax fix. | **DONE (partial S3b/S5)** |\n\n| 2026-12-15 | Release hygiene / About requirement | [Merged PR #90](https://github.com/jamitzky/fjson/pull/90), squash `b4f44d3` | Added persistent `AGENTS.md` and `.agents/skills/fjson-studio-about/SKILL.md` mandating About version/release notes/date/link review for every Studio PR, source-of-truth HTML, frozen Core 0.3 and offline tests. This documentation-only change does not bump Studio; [CI #49640657020](https://github.com/jamitzky/fjson/actions/runs/49640657020) passed. | **DONE** |\n\n| 2026-12-15 | Studio About / release 0.5.0 | [Merged PR #91](https://github.com/jamitzky/fjson/pull/91), squash `7384e69` | Updated Help → About to Studio 0.5.0 (2026-12-15) with current frontends, workspace/multi-pane UI, manual recovery, Apps/J-PDE, LLM/Agent and modular/offline status; linked IDE Programming Handbook, PLAN.md, public Handbook and repo. Core frozen at 0.3. About smoke assertions and regenerated standalone; [CI #49657587882](https://github.com/jamitzky/fjson/actions/runs/49657587882) green including offline Chromium. | **DONE** |\n\n| 2026-12-16 | Studio 0.5.1 release / FJScript sample | [Merged PR #92](https://github.com/jamitzky/fjson/pull/92), squash `99d6567`; [published Studio release](https://github.com/jamitzky/fjson/releases/tag/studio-v0.5.1) | Fixed default `for (i of range(10))` example with regression result **285**; reviewed Help → About 0.5.1, kept Core 0.3; standalone `FJ-Studio.html`, GPL license and SHA256 checksums published. [PR CI #49758794796](https://github.com/jamitzky/fjson/actions/runs/49758794796) and [release CI #49759176107](https://github.com/jamitzky/fjson/actions/runs/49759176107) successful, including real Chromium offline. Python PyPI release workflow unchanged. | **DONE — tagged and published** |\n\n**S1 gate evidence (2026-12-14):** GitHub Actions [49325842198](https://github.com/jamitzky/fjson/actions/runs/49325842198) passed the full Studio Pages build and offline Chromium tests, including modular HTTP vs offline `file://` parity for all three languages, Worker-backed Lorenz/restart, and OPFS copy/paste/delete. Inventory reported 59 files, 1,629,124 bytes, 21,159 lines, 125 internal static edges, 2 valid external edges, **0 missing imports**. File-scheme OPFS probe reports SecurityError in Chromium; OPFS functional roundtrip passed under the localhost browser fixture. S1 is complete: PR #69 squash-merged on 2026-12-14 as `278a3497dd93bd7cc88287cc0cbdf68bf75974bf` after passing CI. Further cross-edition workspace edge-case expansion may continue in subsequent regression PRs.

## S3 gate review (2026-12-15)

**Status: PARTIAL; do not mark S3 complete or begin a wholesale S4 migration yet.**
Evidence: merged PRs #71–#87 and latest green recovery CI [#49622998817](https://github.com/jamitzky/fjson/actions/runs/49622998817). Current `web/app.mjs`: **2,481 lines / 192,867 characters** (baseline: 2,628 lines / 211,096 bytes). Extraction is improving responsibilities, but the stated **100–250-line bootstrap** target is not met.

Completed isolated boundaries: tab model/lifecycle and trusted commands; layout and splitters; editor source, help, results and definitions views; Workspace OPFS, explorer and document codec; versioned preference store; App Worker transport; explicit opt-in Session Recovery (bounded code/data snapshots, restored as unsaved copies).

Remaining S3/S5 interface work:
- Extract large App, J/PDE, agent, LLM and app-manager view implementations from the shell; the renderer dispatch is separate but implementations remain in `app.mjs`.
- Finish auditing duplicated app-view/data validation across the trusted UI and Worker, and verify message/request schema and capability boundaries.
- Decide how generated `web/fjson-studio.html` is published and kept in sync with CI-generated `dist/web/fjson-studio.html`; generated standalone output has passing Chromium parity but the checked-in generated file is not currently an authoritative up-to-date bundle. Do not equate a green rebuild with a refreshed tracked artifact.
- Add an end-to-end browser test of Save/Reload/Restore/Delete Session Recovery across the modular and offline builds, rather than relying solely on the codec tests and general browser startup suite.
- Re-run source/standalone size and startup measurements before declaring S3 gate completion.

**S4 entry criteria:** preserve Core 0.3, first specify one execution-facade contract, backend eligibility/fallback/error reporting and numerical comparison fixtures. Prefer a small vertical slice with interpreter/WASM parity before changing GPU or J dispatch paths; keep architecture gate status explicit.

## 14. Decisions to record as work proceeds

- [ ] Bundler choice (esbuild vs Rollup), with offline Worker proof; schedule as prerequisite if S2/S3 imports exceed current regex build.
- [x] Roadmap precedence: this PLAN.md supersedes original milestone order; `docs/studio-refactor-m1.md` is the supporting S1 coverage document (2026-12-14).
- [x] Studio-first sequencing: FJScript design/PR #68, then Studio refactoring, then fjR (2026-12-14).
- [ ] Whether to retain generated `web/fjson-studio.html` in Git.
- [ ] Exact IR schemas and compatibility/versioning policy.
- [ ] Which existing paths remain public compatibility entrypoints.
- [ ] GPU cache ownership, device-loss policy and memory budgets.
- [ ] Precision/error tolerance policy for cross-backend numerical tests.
- [ ] Whether optional Lite/Web editions are worth maintenance overhead.
- [ ] Whether and when to undertake partial self-hosting.

**Reminder:** PR #69 and S1 are completed. Always re-inspect current code, CI and merge status before editing; milestone gates remain evidence-based and may be reprioritized.


## fjR side quest handoff (2026-12-16)

User authorized starting fjR after the major Studio refactor. See [fjR-plan.md](fjR-plan.md) and [studio/FJR.md](studio/FJR.md). R00 design and portable Core AST fixtures only; no Studio runtime or Core change. S3 remains partial; R10 acceleration requires a stable S4 execution contract. About reviewed against Studio 0.5.1; no visible release change. Baseline CI 49759430356 successful; new PR CI pending. No merge without user approval.


## fjR R05a Studio integration (2026-12-16, PR pending)

- R00 PR #93 and R01 PR #94 merged after green CI and user authorization; Core remains 0.3.
- R05a adds the fjR scalar-expression editor to the shared language facade and trusted Studio UI, with Run and Convert to FJSON/FJ@nice; applies unchanged to the standalone edition and its isolated Worker bundle. No new App grants, persistent R session, or Workspace/recovery type yet.
- **About reviewed/updated:** Studio version and 0.5.1 release notes remain historically accurate; explicit *unreleased development preview* describes fjR without advertising a release. No version bump.
- Check new frontend unit/Node fake-DOM tests and modular/offline Chromium parity. Do not merge until CI passes and the user approves.

## Agent security harness A01–A03

Initial Studio simulation uses the existing Agent panel. A01 adds virtual filesystem, database and HTTPS fixtures with explicit policy and budgets. A02 exposes an opt-in simulation tool to the configured LLM. A03 shows decisions and audit records. The simulation has no real host I/O, FJSON proof checking or general information-flow analysis. Lean integration and real adapters remain future work.

About reviewed at Studio 0.5.1. The released version remains unchanged for this development PR. Core stays at 0.3.

## Agent real resources R01 (2026-12-16)

- Implemented opt-in, exact-path private OPFS reads and create-only writes, plus exact HTTPS GET grants. Exclusive tool mode prevents other agent tools from bypassing the resource gate. Limits and content-free audit are per send.
- Browser CORS and secure contexts apply. Resource results go to the configured model endpoint. This does not establish IFC or Lean proofs. Next: test actual browser I/O and add scoped SQLite or other adapters after policy review.
- **About reviewed/updated:** added an unreleased resource preview. Studio release 0.5.1 and Core 0.3 remain unchanged.

## Agent SQLite resources R02 (2026-12-16)

- Added opt-in named read-only SQLite queries with bound parameters in a disposable Worker. A workspace database can be uploaded as a binary snapshot up to 4 MiB, or an in-memory database can be initialized with user-provided SQL.
- Limits cover rows, response bytes, calls and worker time. The model receives query names and results. Database contents and queries are not formally verified. No persistent SQL writes.
- Browser parity tests cover modular and standalone workers; CI must confirm them. Next: define the fj@lean policy and proof boundary for resource calls.
- **About reviewed/updated:** added an unreleased SQLite preview. Studio 0.5.1 and Core 0.3 unchanged.


## fjR R02a (2026-12-16, PR pending)

- R05a PR #99 merged after green CI and user authorization; Studio fourth frontend now in main.
- R02a frontend-only addition: lexical assignments, eager positional function calls, recursion, scalar if/else, terminal return and custom `%name%` operators. No Core or host permissions changed, no new Studio module boundary, no release.
- **About reviewed:** current Studio 0.5.1 release note remains accurate; unreleased fjR development preview updated to describe R02a bindings, functions and infixes accurately; still clearly not a new Studio 0.5.1 release. About changed; standalone builder must regenerate its output in CI. If a release is cut, update the version/date/notes explicitly.
- Require fresh CI with Chromium offline parity and JS/Python fixtures; merge only on approval.

## fjR R02b1 restricted while (2026-12-16, PR pending)

- R02a PR #101 merged after full green CI and user authorization; core stays 0.3.
- `studio/fjr.mjs` now lowers a braced, scalar-boolean `while` to explicit state passing through `@letrec`, with assignments re-bound into the following program and no global mutable environment. Loop body may only update existing names; nested loops, `for`, `break`, `next`, early return, or conditional writes deferred.
- **About reviewed/updated:** Studio version 0.5.1 and released notes unchanged; a clearly unreleased fjR preview is extended to mention restricted while support and its limitations. The standalone build is generated through CI.
- Require fresh compiler tests, existing FJScript/J regression and Chromium offline parity. Do not merge without approval.

## Separate geplante Spracherweiterungen

- 2026-12-30 · [fjson@extend und iFJNice-Terminal](docs/fjnice-prefix-calls.md) – Gemeinsame FJNice-Syntax P01–P04, gleichberechtigter Sprachtyp E01–E02 und Terminal mit Basisbefehlen T01–T03. Keine Änderung des Refactoring-Umfangs oder von Core 0.3. Nächster Schritt für diese Erweiterung ist P01.
- About reviewed/updated – unverändert, da dieser Entwurf keine Studio-Funktion veröffentlicht.

### fjson@extend / iFJNice development preview

Implemented a JavaScript prefix parser, extend editor, lower terminal
with closeable sessions and basic in-memory file commands. Regression
tests live in js/test-extend-terminal.mjs. About reviewed/updated for the
unreleased preview. Core 0.3 remains unchanged. Browser acceptance and
Python parity remain open.

### Extend format menu
Added conversion to a new extend tab and in-place formatting. About reviewed
and unchanged because the existing extend preview already covers this UI.

### Computed FJNice pipe targets

Added grouped function expressions after a pipe in both parsers, with
shared conformance cases. About reviewed and unchanged because the
existing editor supports the syntax without new controls.

### Studio module loading fix
The terminal and editor now load registered modules referenced by executable
expressions before evaluation. Quoted data is skipped. About reviewed and
unchanged for this correction.

### Extend binding syntax
Prefix let/letrec now accept `:=` as well as `:` in binding objects.
Added evaluation and formatting regression cases. About reviewed and updated
in the unreleased preview; Studio and Core versions remain unchanged.
Standalone rebuilt. Node tests passed. Offline Chromium verification remains
pending because the local Chromium executable is unavailable.

### Extend conversion
Fixed conversion of quotations, logical variables, symbolic names and
binding objects to prefix syntax. The shared corpus covers 121 successful
FJSON-to-extend round trips. About reviewed and updated in the unreleased
preview; Studio and Core versions remain unchanged. Standalone rebuilt.
Offline Chromium verification remains pending in this environment.

### Lower pane splitters
Added vertical splitters with pointer and arrow-key resizing. Closing or
switching tabs rebuilds the visible splitters and redistributes available
space. Lower width preferences are stored separately. The lower area now
defaults to up to three panes, limited by available width. Older saved
single-pane defaults migrate to three on first load. About reviewed and
updated for the unreleased preview. Core 0.3 and Studio 0.5.1 remain unchanged.
Node layout, settings and standalone parity tests passed. Chromium testing
remains pending in this environment.

### Studio output tabs and Format menu
Lower views now use closeable, reorderable tabs matching the editor strip.
New opens Results, Info, HTML and independent Terminal sessions. Format
groups conversion and formatting by FJSON, FJ@ext and FJ@nice.
About reviewed and updated in the unreleased preview. Core remains 0.3
and Studio version remains 0.5.1. Standalone rebuilt. Node IDE and build
parity tests passed. Chromium browser tests are updated and remain pending
because Chromium is unavailable locally.

### FJ@nice `.with.` syntax
Both parsers lower `body .with. {x := value}` to `@let` with
sequential bindings. Shared fixtures cover precedence, nesting, shadowing
and errors. About reviewed and updated for the unreleased preview.
Core 0.3 and Studio 0.5.1 remain unchanged.

### FJ@nice constructors and indexed calls
Both parsers lower `(x,y) => {field := expression}` to a constructor
closure with sequential bindings and an object result. Indexed calls
such as `@p["norm"]` lower to apply/get. Shared fixtures cover arrays,
JSON and logic. The JavaScript J module test covers transpose and fork
through constructor fields. About reviewed and updated for the unreleased
preview. Core 0.3 and Studio 0.5.1 remain unchanged.

### FJ@nice indexed function application
Both parsers accept `p["f"](x)` and `x | p["f"]` as apply/get sugar.
Shared fixtures cover zero and multiple arguments, nested fields and
chained calls. About reviewed and updated for the unreleased preview.
Core 0.3 and Studio 0.5.1 remain unchanged.

### FJ@nice class formatting
The format menu preserves constructor and indexed method syntax even when
prefix calls occur in the same source. Prefix argument spacing is retained.
Language-boundary tests check syntax, AST equality and idempotence.
About reviewed and updated for the unreleased preview. Core 0.3 and
Studio 0.5.1 remain unchanged.

### Recursive FJ@nice objects and `~`

Both parsers lower constructors to `@letrec`, reserving field names before
parsing. Identity fields matching parameters are exported directly. Added
`~` as a low-precedence alias for `.with.`. Shared tests cover recursion,
parameter exports, shadowing and binding precedence. About reviewed and
updated for the unreleased preview. Core 0.3 and Studio 0.5.1 unchanged.
