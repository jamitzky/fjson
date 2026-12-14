# Studio refactoring — M1 baseline and regression contract

Status: **in progress** (2026-12-14). This is the first *Studio-focused* baseline, complementary to the broader repository refactoring roadmap in [PLAN.md](../PLAN.md). No runtime or Core 0.3 semantics changes in this milestone.

## Constraints / invariants

1. Frozen FJSON Core **0.3**, no interpreter fork.
2. FJSON, FJ@nice, and FJScript compile into the same canonical FJSON expression/AST; language translation must not grant host capabilities.
3. Browser modules and the generated `web/fjson-studio.html` must produce equivalent observable results.
4. Generated HTML works from `file://` without external services or network; do not hand-edit it.
5. Existing tabs, layouts, commands, workspace operations, app sandbox, worker execution, DOM rendering, J and LLM functions remain available.
6. WebGPU availability is optional; distinguish *unsupported*, *fallback*, and *failed* outcomes.

## Existing component boundaries

| Area | Present implementation / dependencies | Refactor seam |
| --- | --- | --- |
| UI shell, state, tabs, layout, editor, commands | `web/app.mjs`, `web/index.html`, `web/style.css` | independent state/events/commands, then layout and editors |
| Language frontends | `js/fjson.mjs`, `studio/fjnice.mjs`, `studio/fjscript.mjs` | shared language registry; preserve public exports |
| App execution + sandbox | `web/app.mjs`, `web/app-worker.mjs` | shared validator/compiler and explicit worker adapter |
| Workspace / persistence | `web/app.mjs` | services with host-capability boundaries |
| Reference, examples, help | `web/reference-catalog.mjs`, `web/showcase.mjs`, `web/tutorial.mjs`, `studio/help.mjs` | presentation separated from canonical content |
| J/PDE/WASM/WebGPU | `compiler/wasm/*`, `compiler/array/*`, `web/app.mjs` | pure eligibility/IR + backend dispatch |
| LLM / GPU tensors | `compiler/wasm/tensor.mjs`, `web/app.mjs` | backend/model service + UI plugin |
| Standalone pipeline | `web/build-standalone.mjs` | bundle all new modules and worker source |

Known coupling risks from PLAN.md: duplicated app data/validation between main and worker; duplicated stencil eligibility; regex-based standalone module assembly; UI dependencies inside J auto execution path.

## Current CI baseline (inventory, not a passing claim)

The workflow `.github/workflows/studio-pages.yml` already executes JS interpreter/module/example suites, the FJScript suite `js/test-fjscript.mjs`, shared FJ@nice tests, WASM/J/PDE/GPU tests, handbook checks, and offline Chromium checks `web/test-offline.py` and `web/test-handbook-apps.py`. The current standalone builder is `node web/build-standalone.mjs`. S1 now also runs `node scripts/studio-inventory.mjs` and the dedicated offline smoke `web/test-studio-frontends.py` in CI. The additional test covers real browser execution and tab switching for FJSON, FJ@nice, and FJScript (including loop lowering and one syntax error), not yet complete modular/standalone parity. Its import/export rewriting requires explicit updates each time an ES module is added.

### Reproduce locally (Node 24, Python 3.12)

```sh
node web/build-standalone.mjs
node js/test.mjs
node js/test-modules.mjs
node js/test-fjscript.mjs
node js/test-fjnice-shared.mjs
node js/test-pages.mjs
node compiler/wasm/test.mjs
node --test js/test-j-auto.mjs js/test-stencil-wasm.mjs
node --test js/test-j-pde-backends.mjs js/test-stencil-gpu.mjs
node web/test-reference.mjs
node web/test-handbook-apps.mjs
python -m pip install playwright==1.56.0
python -m playwright install chromium
python web/test-offline.py
python web/test-studio-frontends.py
python web/test-handbook-apps.py
```

For the *authoritative* full suite use the commands in `.github/workflows/studio-pages.yml`. Record the current main SHA, job URL, browser version, OS, byte sizes and timing before claiming a complete measured baseline.

## Regression matrix to close before M2

| Scenario | Modular | Standalone file:// | Existing automated coverage | M1 next action |
| --- | :---: | :---: | --- | --- |
| FJSON evaluation and error semantics | required | required | `js/test.mjs`, `js/test-pages.mjs`, `web/test-studio-frontends.py` | modular/standalone parity still needed |
| FJ@nice translation and formatting | required | required | `js/test-fjnice-shared.mjs`, `web/test-studio-frontends.py` | formatting + modular/standalone parity still needed |
| FJScript bindings, loops and errors | required | required | `js/test-fjscript.mjs`, new `web/test-studio-frontends.py` | worker + modular/standalone parity still needed |
| Upper/lower tabs, layouts, splitters | required | required | offline browser suite (inspect individual cases) | record coverage gaps |
| Workspace copy/delete/paste/save/reload | required | required | offline browser suite (inspect individual cases) | add missing flows |
| Worker apps + malicious/invalid JSON view | required | required | browser + app suites (verify) | enforce equivalent sanitization |
| HTML DOM, plot rendering and events | required | required | `handbook/test-dom.mjs` | browser smoke parity |
| J diffusion, Burgers, KdV, WASM fallback | required | required | J/PDE suites | record numerical tolerance |
| LLM loading, Inspector and conversation | required | required | GPU tests are conditional | add CPU deterministic smoke |
| No-network offline use, generated file equivalence | n/a | required | `web/test-offline.py`, `web/test-single-file.py` | verify no accidental fetches |

## Acceptance and evidence

M1 is **not complete** until:
- a reproducible file/LOC/bundle inventory and dependency graph are committed;
- regressions and coverage gaps have test names and owners; identified missing critical checks are implemented;
- the full CI run is green on the baseline PR and offline Chromium is exercised;
- exact commit SHA, CI run link, generated-file byte size, and timing/results are recorded.

No optimizations, code moves, deletion, or behavioral changes belong in this milestone. Subsequent M2 is the *language registry* only after this gate passes; the broader repo-wide milestones in PLAN.md remain separate until reconciled explicitly.
