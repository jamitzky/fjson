# fjR — implementation plan and handoff (R00 / revision 1.3)

Core **0.3 frozen**. User authorized starting fjR on 2026-12-16, after FJScript and the major Studio refactor. This repository plan is the operational roadmap, condensed from the earlier detailed planning drafts 1.0–1.2; [studio/FJR.md](studio/FJR.md) is the normative design contract. General refactoring [PLAN.md](PLAN.md) is not replaced.

## Resume protocol

Read this file, studio/FJR.md, CORE.md, SEMANTICS.md, SECURITY.md, AGENTS.md, PLAN.md and ide_programming_handbook.md. Refresh main, PRs and CI. Work only on next card, on a fresh branch after prerequisite PR merges. Record actual test commands/results, commit/PR, blockers, next card in the same PR. No merge/release without explicit user authorization. No new Core forms or semantics; no unrelated refactoring. For Studio changes review About, update architecture docs, rebuild offline bundle, run Chromium parity. Never claim unsupported R features or unrun tests.

## R00 audit — 2026-12-16

Baseline `334182b99cf6cef0015b30f10a8b790aeabbfdf2`; FJScript PR #68 merged; Studio 0.5.1 published. Only open PR at audit #50 (Jupyter). [Main CI 49759430356](https://github.com/jamitzky/fjson/actions/runs/49759430356) success on exact baseline: Node 24, standalone build, interpreter/module/frontend/Studio regression, Python selected suites, Chromium offline/modular parity, deploy. Release CI 49759176107 also success on release commit 99d6567. S3 partial, S4 execution facade not implemented. User approved fjR start; no need to wait for unrelated UI work, but R10 depends on execution contract.

Read Core/grammar/semantics/security, JS/Python interpreter/registry/ModuleLoader, FJScript compiler and tests, FJ@nice, language facade, Studio tab/commands/editor, Workspace/recovery, run/worker/standalone, reference catalog, J module, CI, AGENTS/IDE handbook. ROMP master contains README, Romp_01a.R and two PDFs, no license file and API license null. Use independently implemented ideas and mathematical examples, no direct code reuse without license clarification.

Concrete integration: studio/languages.mjs compileLanguage/convertLanguage/getLanguageDiagnostics; studio/fjr.mjs future entry; studio/tab-model.mjs, source-editor.mjs, commands.mjs; workspace-documents.mjs lacks .fjs recognition, session-recovery.mjs allowlist json/nice/script; web/app.mjs runActive/evaluateStudio; web/app-worker.mjs; web/build-standalone.mjs explicit inlining; web/reference-catalog.mjs; modules/r.fjsonl future namespace; web/j-library.mjs mirrors J source. No automatic .fjapp support. Plotting uses existing validated SVG patterns in web/dom.mjs and App renderer, not raw HTML in text Results. See S01–S13 in design contract for precise choices and restrictions.

R00 deliverables: this plan, studio/FJR.md, hand-written portable AST fixtures and runners, CI wiring. No lexer/runtime/Studio behavior changes. About reviewed against current 0.5.1; no visible release change. Local git clone unavailable (DNS/network blocked); no local baseline or fixture execution claimed. CI on this PR is required to validate sketches; R00 is ready for review, not DONE until green and merged.

## Milestones (one card at a time)

| Card | Deliverables and acceptance | Status |
|---|---|---|
| R00 | Audit, design contract, portable AST sketches and baseline evidence; both runtime fixture runners green | DONE / PR #93 merged |
| R01 | Lexer/Pratt parser, bounded scalar lowering, common JS/Python fixtures and diagnostics | DONE / PR #94 merged, CI green |
| R05a | Fourth editor via languages facade, run/convert to FJSON and FJ@nice, interpreter-first, menu/tab/standalone, 4-language Chromium parity; no Workspace/App expansion yet | DONE / PR #99 merged (CI 49856592074) |
| R02 | Split cards: R02a lexical functions/assignments/infix (done); R02b1 state-threaded while (done); R02b2 integer-range for/break/next/early return (review) | R02a DONE; R02b1 DONE; R02b2 REVIEW |
| R03 | modules/r.fjsonl, c/seq/:/length, scalar/vector arithmetic, exact recycling, empty arrays, numeric coercion, %%/%/%/%in%; JS/Python parity and safe module install | TODO |
| R04 | Tagged lists, names, 1-based [ and [[, $, positive then zero/negative/logical index, copy-on-modify; explicit errors and no data-as-code | TODO |
| R05b | .fjr/.fjs file codec, explicit .R import, shell complete-program semantics, recovery, offline and reference; persistence only via tested session contract | TODO |
| R06a | lapply/sapply (list vs simplification), Reduce, native pipe, sum/mean/min/max/variance/sd, abs/sqrt/round/sin/exp and selected statistics; callback once, exact named options, empty and heterogeneous results, portable numerical fixtures | TODO |
| R06b | plot(y), plot(x,y), p/l/b, labels, portable PlotSpec and validated offline SVG; malformed/oversize/nonfinite rejection, constant/single-point axes, text Results preserved | TODO |
| R06c | MVP gate: handbook/tutorial/reference, compatibility matrix, examples and full regression; publish only on approval | TODO |
| R07 | Tagged NA/NaN/Inf, three-valued logic, na.rm and missing index semantics, portable serialization | TODO |
| R08 | Column-major matrices, J adapter, %*%/%o%/optional %x%, apply/mapply/vapply and sapply matrix simplification; shape/layout and numeric parity | TODO |
| R09 | Data frames, equal-length named columns, selection and basic statistics; no tidyverse NSE | TODO |
| R10 | ROMP 2.0: pure array/reduction analysis, J/Tensor IR, WASM/WebGPU eligibility/fallback, reference comparisons, benchmark metadata and FP32/64; stable execution facade prerequisite | TODO |
| R11 | Interop, optional existing Jupyter/CLI adapter, docs, full conformance, release 1.0 only after approval | TODO |

R05a intentionally precedes R02. R06a/b/c split for small PRs. R09 and R10 may be independent after R08. Additional plotting (lines/points/hist/barplot/boxplot/curve/image/contour/persp) after basic plot contract; no graphics device side effects. Optional vapply/mapply/apply and matrix infixes R08. No arbitrary R packages. Estimates from planning: R00–R01 1.5–3 developer days; R05a 0.5–1; MVP 11–23.5 total; later 12–23 additional, not deadlines.

## Regression commands

From repo root: `node js/test-fjr-design.mjs`; `python -m unittest discover -s tests -p test_fjr_design.py` (new R00). R01 adds `node js/test-fjr.mjs` and shared Python fixture runner. Existing: `node js/test.mjs`, `node js/test-modules.mjs`, `node js/test-fjscript.mjs`, `node js/test-studio-languages.mjs`, `node js/test-fjnice-shared.mjs`, `node js/sync-registry.mjs --check`, `python -m unittest discover -s tests` (full suite in release.yml; not claimed on main CI). UI: `node web/build-standalone.mjs`; assemble dist/web/fjson-studio.html per studio-pages.yml; `python web/test-single-file.py`, `python web/test-offline.py`, `python web/test-studio-frontends.py` with Playwright/Chromium. Backend tests per workflow: compiler/wasm/test.mjs, js/test-j-auto.mjs, js/test-j-pde-backends.mjs, js/test-stencil-wasm.mjs, js/test-stencil-gpu.mjs. R oracle optional, not runtime dependency. Distinguish analytical expected values from actual Rscript results.

## Reference programs (targets, not yet compiled)

factorial(5)=120; loop sum 1:10=55; custom squared distance 3 %dist2% 7=16; sapply(1:5,function(x)x^2)=[1,4,9,16,25]; lapply always list; plot of damped sine; ROMP inverse-distance sum((1/x-1/y)^2) for x=[1,2,4], y=[2,4,8] = 0.328125; midpoint pi integration; point-cloud local density via nested sapply (historical ROMP README); column-major matrix product fixtures. Compare against interpreter before acceleration, no benchmark claims.

## Progress / next card

- 2026-12-14 plan 1.0: ROMP/FJScript review, roadmap.
- 2026-12-16 plan 1.1: refactor audit, early Studio slice.
- 2026-12-16 plan 1.2: user requested lapply/sapply/plot/% infixes; added contracts.
- 2026-12-16 R00 complete: design PR #93 passed CI 49766728835 and was merged as 1cf5490 on explicit user authorization. No Core changes.
- 2026-12-16 R01 complete: PR #94 passed CI 49799280415 and merged as 042f423c91e109012d2689b0cadd69f7c3d904e0 on user approval. R05a started: feature/fjr-r05a-studio, fourth frontend, editor, conversions and offline parity tests. About retains released 0.5.1 facts and adds an explicitly unreleased development preview. No Core or App capability change.
- 2026-12-16 R01 started: feature/fjr-r01-expressions, PR #94. Pure scalar-expression frontend, JS interpreter tests plus shared JS/Python AST conformance fixtures; Studio and Core unchanged. Early CI identified malformed numeric-fragment diagnostic; fixed on branch. PR CI for latest head is the R01 acceptance gate; do not merge without approval.

```yaml
core_version: '0.3'
active_card: R02b2
status: review
active_branch: feature/fjr-r02b2-control
next_card: R03
gate: R02b2 green CI and user-authorized merge
```

## R02a progress (2026-12-16)

- R05a PR #99 CI 49856592074 success and merged as 3c1d8cbc95da39f6c857982406a6ba974f76e5b3 on user instruction to continue.
- R02a implements complete-program lexical bindings via nested @let, self-recursive function via @letrec, positional eager calls, scalar if/else, terminal return(expression), plus lexical custom %name% infixes. Uses private generated identifiers; no R mutable environments or unknown host bindings. Compiler-created closure capture is an immutable snapshot when the source name is rebound later; not full mutable R semantics.
- For/while/break/next, mutation of captures, conditional assignments, R defaults/named calls and vectors stay deferred. Tests cover JS evaluation and Python execution of independent AST fixtures. Core 0.3 unmodified.
- PR CI is the acceptance gate. About updated: released 0.5.1 remains unchanged, the explicitly unreleased fjR preview now identifies R02a's added bindings, functions, and infixes, and lists deferred semantics. No Studio UI/packaging change in R02a. No merge without approval.

## R02b1 progress (2026-12-16)

- R02a PR #101: complete CI 49889102388 success and user-authorized squash merge eed638542d6d6140a3b3f8aa0014665a4d2bcbcc.
- R02b1 is an isolated compiler-only, restricted `while` slice: compile `while(logical) { body }` to state-passing `@letrec` function; propagate known visible variable values via `@list` and `@get`. Existing captured bindings, including function parameters, are threaded as a snapshot; no R mutable environments. Reject new variables inside loops and nested loops until R02b2. Only explicit braced blocks. No break/next, early return, or conditional mutation in loops yet. For-iteration remains R02b2 because range/vector handling has a separate semantics gate.
- Test fixtures exercise zero/one/multiple iteration, arithmetic state, function scope, sequential loops, parser restrictions and AST portability, using unchanged JS interpreter. Same Studio/Worker capability boundary, no new runtime primitives. Full CI pending; no merge without approval. About retained unreleased preview wording and extended for while support, no Studio version bump.


## R02b2 progress (2026-12-16)

- R02b1 PR #105 passed CI 49890003104 and was merged as 37aa18101dbcd5471dda9e1b4c783f242122385f on user instruction.
- R02b2 adds braced integer-range for loops, descending ranges, nested loops with existing bindings, break/next, braced conditional state updates and early function returns. Control packets carry state and return values through Core 0.3 closures. Range bounds are evaluated once.
- New bindings inside control blocks and function rebinding there remain deferred. A nested for iterator must already be bound. General vectors and colon expressions outside for await R03. Runtime recursion remains subject to existing interpreter limits.
- JS execution and Python execution of serialized compiler AST fixtures cover the new control paths. CI including offline Chromium is the acceptance gate. No merge without user authorization.
- About reviewed/updated for the unreleased preview; Studio 0.5.1 and Core 0.3 remain unchanged.
