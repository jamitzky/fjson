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

The workflow `.github/workflows/studio-pages.yml` already executes JS interpreter/module/example suites, the FJScript suite `js/test-fjscript.mjs`, shared FJ@nice tests, WASM/J/PDE/GPU tests, handbook checks, and offline Chromium checks `web/test-offline.py` and `web/test-handbook-apps.py`. The current standalone builder is `node web/build-standalone.mjs`. S1 now also runs `node scripts/studio-inventory.mjs` and the dedicated offline smoke `web/test-studio-frontends.py` in CI. The additional test exercises both real browser editions: modular `web/index.html` through a local HTTP server and a truly offline `file://` standalone copy. It compares FJSON, FJ@nice and FJScript evaluations, tab switching, FJScript loop lowering and syntax errors. Worker, layout and workspace cross-edition parity still need deeper test scenarios. Its import/export rewriting requires explicit updates each time an ES module is added.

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
| FJSON evaluation and error semantics | required | required | `js/test.mjs`, `js/test-pages.mjs`, `web/test-studio-frontends.py` | core frontend modular/standalone smoke implemented; extended errors remain |
| FJ@nice translation and formatting | required | required | `js/test-fjnice-shared.mjs`, `web/test-studio-frontends.py` | basic frontend parity implemented; formatting parity still needed |
| FJScript bindings, loops and errors | required | required | `js/test-fjscript.mjs`, `web/test-studio-frontends.py` | basic frontend parity implemented; worker parity still needed |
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

## S1 observed CI results (2026-12-14)

- GitHub Actions run **49304984323** failed in the Node regression step because the new inventory script counted two valid relative imports outside its selected directory roots (both into `benchmarks/diffusion-2d.mjs`) as missing files. This is a measurement-tool false positive, **not an application regression**.
- Fix committed: distinguish dependencies within the measured roots from existing external relative imports and genuinely absent files. The script still fails on genuinely missing relative imports.
- Source measurements extracted from that failed job: **59 measured files, 1,629,124 source bytes, 21,159 lines, 125 internal static edges** (inventory scope: `web/`, `studio/`, `js/`, `compiler/`, `dialects/`; generated standalone included). For reference: `web/app.mjs` **211,096 B / 2,628 lines**; standalone generated HTML **778,212 B / 9,205 lines**; `web/app-worker.mjs` **5,324 B / 51 lines**. Numbers are from the CI checkout at that run, not a local untracked snapshot.
- Follow-up commits wire the cross-edition browser test. **No claim of a passing current-head CI is made until a new run actually completes.**

## S1 follow-up: Worker, Workspace and cross-edition coverage (2026-12-14)

- CI run [49306208397](https://github.com/jamitzky/fjson/actions/runs/49306208397) failed before browser tests because a prior inventory edit had inserted literal `\\n` text into JavaScript; fixed in commit `8ac799c5`. This is a tooling syntax error, not evidence of an application regression.
- `web/test-studio-frontends.py` now runs deterministic worker-backed Lorenz plotting/restart in both editions and compares SVG point strings in addition to the three language frontends.
- Existing `web/test-offline.py` already covered an OPFS workspace write/reload/open/run round trip. Extended it with file Copy, collision-safe Paste (result `sample copy.fjn`), Download button presence and Delete with confirmation.
- Verification gate still open until the latest head has completed full green CI. Worker app negative/sandbox cases continue to be exercised by pre-existing app tests; their coverage should be independently audited before declaring S1 complete.

- Subsequent CI [49324792760](https://github.com/jamitzky/fjson/actions/runs/49324792760) reached Chromium and found that the new OPFS copy test used a nested `has=` locator anchored to the entire explorer; this could not match within the individual file row and timed out. Changed it to direct `.workspace-row` text matching. New CI verification pending; do not mark S1 complete yet.

## S1 final CI evidence / handoff

- **PASS:** [GitHub Actions 49325842198](https://github.com/jamitzky/fjson/actions/runs/49325842198), build + Node regressions + Chromium offline browser tests and the new cross-edition smoke.
- Deterministic inventory: **59 files, 1,629,124 source bytes, 21,159 lines, 125 internal static import edges, 2 existing imports outside inventory roots, 0 unresolved imports**.
- Chromium confirmed OPFS workspace roundtrip, copy/paste/delete, Worker restart/cancellation, FJSON/FJ@nice/FJScript frontends, and modular HTTP/standalone `file://` parity including Worker-backed Lorenz plotting.
- **Environment caveat:** direct `file://` OPFS capability probe throws `SecurityError` in this Chromium fixture. Functional OPFS tests use the localhost-delivered Studio; offline `file://` tests must not demand browser filesystem privileges.
- **Review-ready**, not merged. Actual code extraction starts in S2 after PR #69 merge; Core 0.3 is frozen.
