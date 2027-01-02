# FJSON Studio IDE — Internal Programming Handbook

**Repository:** [jamitzky/fjson](https://github.com/jamitzky/fjson)  
**Document:** `ide_programming_handbook.md` (repository root)  
**Last reconciled with `main`:** 2026-12-16 (Studio 0.5.1 release preparation)  
**Audience:** maintainers, coding agents, contributors, and future refactoring sessions.  
**Version invariant:** **FJSON Core is frozen at 0.3**. FJSON **Studio** has an independent version and release notes.

> This describes the **actual current implementation**, not the intended end-state. Sections explicitly identify unfinished refactoring. Check source and CI before assuming an interface is stable. `PLAN.md` remains the authoritative roadmap; `AGENTS.md` and `.agents/skills/fjson-studio-about/SKILL.md` are mandatory contributor instructions.

## Contents

1. [Architecture at a glance](#1-architecture-at-a-glance)
2. [Source tree and module responsibility](#2-source-tree-and-module-responsibility)
3. [Bootstrapping and application state](#3-bootstrapping-and-application-state)
4. [Languages and execution](#4-languages-and-execution)
5. [Tabs, views, and layout](#5-tabs-views-and-layout)
6. [Commands and event wiring](#6-commands-and-event-wiring)
7. [Workspace and document lifecycle](#7-workspace-and-document-lifecycle)
8. [Persistence and session recovery](#8-persistence-and-session-recovery)
9. [Apps, workers, and security boundaries](#9-apps-workers-and-security-boundaries)
10. [Scientific apps, J/PDE, WebAssembly, and WebGPU](#10-scientific-apps-jpde-webassembly-and-webgpu)
11. [LLM and agent panels](#11-llm-and-agent-panels)
12. [Modular website and offline standalone build](#12-modular-website-and-offline-standalone-build)
13. [Testing, CI, and release procedure](#13-testing-ci-and-release-procedure)
14. [How to implement changes safely](#14-how-to-implement-changes-safely)
15. [Known architectural debt and the next steps](#15-known-architectural-debt-and-the-next-steps)
16. [Quick navigation / symbols](#16-quick-navigation--symbols)

## 1. Architecture at a glance

```text
web/index.html + web/style.css
             │
             ▼
      web/app.mjs                ← trusted composition root, still large
        ├── studio/*            ← language, state, view, persistence services
        ├── js/fjson.mjs        ← FJSON 0.3 interpreter/core (FROZEN)
        ├── js/modules.mjs      ← FJSON module loader
        ├── compiler/wasm/*     ← WASM/J/numerical backends
        ├── compiler/array/*    ← tensor/array IR and stencils
        ├── web/dom.mjs         ← constrained DOM preview adapter
        └── web/app-worker.mjs  ← isolated user-App execution
                  ▲
                  │ bounded JSON requests/responses via
                  │ studio/app-worker-transport.mjs
                  ▼
           user App view/update

web/build-standalone.mjs
        │ reads web/index.html, CSS, modules, Worker
        ▼
web/fjson-studio.html ──→ dist/web/fjson-studio.html
(single-file offline edition; generated artifact)
```

**Important:** Studio is not yet a small bootstrap. `web/app.mjs` still owns substantial integration, numerical execution, and feature UI. The intended shared execution facade and feature registry are **future milestones**, not existing production APIs.

### Architectural boundaries

- **Core:** the 0.3 FJSON evaluator and its language semantics. Never edit merely to simplify a Studio frontend.
- **Trusted host:** Studio UI, filesystem access, command registration, GPU/Worker creation, network-related agent operations. These must not leak to untrusted App programs.
- **Pure/mostly pure modules:** language translation, tab selection, layout calculations, document formats and testable controllers accept data or injected callbacks.
- **App execution:** source is validated, interpreted with resource limits and, where available, executed in a dedicated Worker. UI trees and data are JSON-bounded; Apps do **not** receive raw DOM, OPFS, Studio command registry, or GPU handles.

## 2. Source tree and module responsibility

Paths are relative to the repository root.

| File / group | Current role |
| --- | --- |
| `web/index.html` | Editable modular Studio HTML: toolbar, menus, editor panes, settings, About, lower views. |
| `web/style.css` | Studio presentation, multi-pane layout, responsive styling. |
| `web/app.mjs` | Trusted host and integration root: tab state, app launch, execution dispatch, features, command wiring, startup. |
| `web/build-standalone.mjs` | Assembles a single-file HTML build with inlined modules and Worker source. |
| `web/fjson-studio.html` | Generated single-file output; **do not treat as primary editable source**. |
| `web/app-worker.mjs` | Dedicated user-App Worker: compile, update, render and bounded messages. |
| `web/dom.mjs` | DOM preview adapter, validation/painting of supported DOM representation. |
| `web/showcase.mjs`, `web/tutorial.mjs`, `web/handbook-apps.mjs` | Bundled lessons, tutorials and handbook applications. |
| `web/j-library.mjs`, `web/dialect-library.mjs`, `web/reference-catalog.mjs` | J library, dialect data, reference metadata. |
| `js/fjson.mjs`, `js/registry.mjs`, `js/modules.mjs` | Core interpreter, registration and module loading. Core **0.3** is frozen. |
| `studio/fjnice.mjs`, `studio/fjscript.mjs`, `studio/fjr.mjs` | FJ@nice, FJScript and fjR frontends (fjR R01 scalar subset). |
| `studio/languages.mjs` | Common language-facing compile/format/convert/diagnostic API. |
| `studio/tab-model.mjs`, `studio/tab-lifecycle.mjs` | Tab types, visibility, recency, close/reorder selection. |
| `studio/commands.mjs` | Trusted-only command registry and DOM event registration. |
| `studio/layout-model.mjs`, `studio/layout-controller.mjs` | Pane limits, weights, layout calculations and upper splitters. |
| `studio/lower-pane-controller.mjs` | Lower Results/Info/HTML view selection and layout. |
| `studio/source-editor.mjs`, `studio/editor-controller.mjs` | Editor DOM, input interaction, cursor/line updates. |
| `studio/results-controller.mjs`, `studio/definitions-controller.mjs` | Results rendering, definition previews. |
| `studio/view-shell.mjs`, `studio/help-tab-view.mjs`, `studio/help.mjs` | View shell, special-tab dispatch, Help UI/content. |
| `studio/workspace-service.mjs` | OPFS workspace paths/list/read/write/mkdir/delete. |
| `studio/workspace-explorer.mjs` | Workspace tree/file browser UI and operations through injected callbacks. |
| `studio/workspace-documents.mjs` | File classification, validation, serialization, tab–file metadata. |
| `studio/settings-persistence.mjs` | Versioned UI preference persistence. |
| `studio/session-recovery.mjs` | Explicit opt-in editor snapshots and snapshot validation. |
| `studio/app-worker-transport.mjs` | Worker construction, request IDs, timeout and disposal. |
| `studio/app-manager-view.mjs` | Trusted App Manager UI; registry/OPFS operations provided by host. |
| `studio/j-pde-controls.mjs` | 1D Diffusion, Burgers, KdV controls and stability checks. |
| `compiler/wasm/*`, `compiler/array/*` | WASM compiler/runtime, matrix/tensor kernels, stencils, J auto backend and GPU helpers. |
| `dialects/*` | Dialect support and algebra inspection. |
| `handbook/*` | Handbook build, examples and documentation tests. |
| `js/test-studio-*.mjs`, `web/test-*.py` | Unit and browser/standalone tests. |
| `.github/workflows/studio-pages.yml` | CI: build, tests, offline artifact, Pages publication on `main`. |
| `PLAN.md`, `docs/studio-refactor-m1.md` | Roadmap, acceptance gates, progress, baseline/reference register. |
| `AGENTS.md`, `.agents/skills/fjson-studio-about/SKILL.md` | Mandatory agent and About/release checklist. |

New modules should normally live in `studio/` for Studio concerns. Put numerical code in the appropriate compiler/library directory. **Do not create a second central implementation of already extracted behavior.**

## 3. Bootstrapping and application state

The browser loads `web/index.html` → `web/app.mjs` as an ES module. `app.mjs` imports the interpreter, frontends, UI controllers, persistence services and optional numerical backends. It then binds controls and creates the initial editor session.

Important host-owned state currently includes:

- `tabs`: ordered array of tab objects; `active`: active tab; `visibleTabs`: pane selection.
- `recency`: focus order; `nextId`, `tabCounts`, `dataCount`: identification and labels.
- `upperPaneLimit`, `lowerPaneCount`, `paneWeights`: layout.
- `interpreter` and `moduleLoader`: active interpreted environment.
- `studioApps`: registered built-in/user Apps; App Manager reads it via injected callbacks.
- Per-tab `view`, optional `app`, `llm`, or `agent` state.

Current startup ends with a default three-tab code/data/code arrangement, definitions rendering, status initialization and loading persisted user Apps. A handbook App may be launched from the `handbook-app` query parameter.

**Current limitation:** not all mutable host state is encapsulated in a dedicated state store. Refactor in small steps and preserve ordering of initialization, event listeners, focus and disposal.

## 4. Languages and execution

### Frontend path

```text
Editor text (JSON / FJ@nice / FJScript / fjR)
    │
    ▼
studio/languages.mjs
    ├── FJSON JSON → parsed AST
    ├── FJ@nice   → translateNice(...)
    ├── FJScript  → translateScript(...)
    └── fjR       → translateR(...)
    │
    ▼
js/fjson.mjs Interpreter (reference execution)
    ├── js/modules.mjs ModuleLoader
    ├── J and dialect libraries
    └── optional specialized WASM / WebGPU paths in host
```

`studio/languages.mjs` provides `listLanguages`, `compileLanguage`, `formatLanguage`, `convertLanguage`, `getLanguageDiagnostics` and `languages`. Use these entry points instead of duplicating parsing/formatting decisions across editor, Worker and Apps.

The user-visible frontends are FJSON, FJ@nice, FJScript and fjR (R05a scalar-expression development preview). fjR uses `studio/fjr.mjs` and returns portable Core 0.3 AST. It supports interpreter execution and conversion to FJSON/FJ@nice, but not reverse fjR conversion, fjR formatting, R assignments, functions, vectors, packages or plotting. Its `.fjr` tab is not yet a Workspace file type or recovery format (R05b). The standalone builder embeds fjR into the page and Worker using a private IIFE. FJScript loops are lowered by its frontend; **the frozen FJSON 0.3 core is not extended with new imperative loop primitives**.

### Running an editor

The host `runActive()` handles active tabs. A **data** tab is parsed as literal JSON and bound to its `@data...` variable; it must not evaluate strings with `@` as code. A **code** tab compiles according to its language and executes in the interpreter or appropriate existing specialized path. Results are delivered through the lower Results controller.

`execute(ast,{backend:'auto',fallback:'js'})` appears in `PLAN.md` as a **conceptual S4 target** only. **It is not a currently unified, callable production facade.** Do not write code that assumes it already exists.

## 5. Tabs, views, and layout

### Tab model

`addTab(kind, initial, language, app)` in `web/app.mjs` constructs a tab, adds it to `tabs`, then activates it. Typical fields:

```js
{
  id, kind, app, language, fileType, label,
  binding, content, filename, dirty, module,
  dialect
  // optional workspacePath, workspacePrevious, view, llm, agent
}
```

These are illustrative host fields, **not** a frozen public schema. `studio/tab-model.mjs` provides `tabType`, `paneCapacityForWidth`, `describeDataBindings`. `studio/tab-lifecycle.mjs` computes recency/visible/close/reorder decisions.

### View creation and cleanup

```text
addTab() → activateTab() → refreshView()
                          ↓
                        makeView()
                          ├── createTabViewShell()    (studio/view-shell.mjs)
                          ├── renderSpecialTabView() (trusted handler map)
                          ├── createHelpTabView()
                          └── createSourceEditorView()
                          ↓
                        editorGrid pane
```

The view shell creates the pane, header and focus wiring. Special App, Workspace, LLM and Agent views are dispatched via an injected map. The actual feature implementation still partly lives in `web/app.mjs`. Focus and close behavior matters: closing an LLM tab disposes its resources, agent tabs abort owned requests, and user App tabs dispose their Worker.

When adding a tab type, update the model/dispatch/close lifecycle and standalone test as appropriate. Do not assign arbitrary user-created code access to the trusted handler map.

### Upper and lower panes

`studio/layout-model.mjs`: `lowerPaneSelection`, `clampPaneCount`, `paneColumns`, `resizedPaneWeights`. The lower controller creates, closes and reorders Results, Info, HTML and Terminal tabs. Results, Info and HTML reopen as single views. Each Terminal creates an independent panel and session. Both areas use vertical splitters with pointer and keyboard support. Lower splitters are rebuilt when visible tabs change, and their width preferences are stored separately. Window width and the configured pane limit determine how many tabs can appear side by side.

`layoutPanes()` in `app.mjs` reconciles visible tabs, pane focus, CSS geometry and tab strip. `focusTab()` changes active/recency without re-creating the underlying tab. Test responsive widths and accessible keyboard/pointer behavior whenever layout changes.

## 6. Commands and event wiring

`studio/commands.mjs` exports `createStudioCommandRegistry()`, returning `register(id,handler,options)`, `bindClick(id,element)` and `list()`.

The **registry is trusted UI infrastructure only**; do not pass it to FJSON, App `view`/`update` calls, or the Worker. Command IDs and duplicate registrations are validated. `web/app.mjs` uses commands for toolbar/menu actions and feature launch.

When introducing a new command, bind to existing DOM elements with explicit authorization and add tests. Avoid exposing a generic arbitrary “invoke Studio command” App capability.

## 7. Workspace and document lifecycle

### Storage boundary: OPFS

`studio/workspace-service.mjs` receives `getDirectory` from the browser host. All operations stay below the OPFS folder `fjson-workspace`. Important current limits:

- Workspace relative paths: at most **240 characters**, **12 path components**, validated names (no `.`/`..`).
- Workspace files: at most **65,536 bytes** per read/write.
- Directory listing: at most **256 entries**.
- A write requires either a new file or the expected previous contents; conflicting/externally changed files are **not silently overwritten**.
- Only one concurrent workspace write is allowed by this service instance.
- OPFS depends on browser/origin capabilities; `file://` may not provide OPFS, although the standalone editor itself can run offline.

Key operations: `workspaceList`, `workspaceRead`, `workspaceWrite`, `workspaceMkdir`, `workspaceDelete`; `workspaceDirectory` and `workspaceParts` support them.

### UI and document formats

`studio/workspace-explorer.mjs` renders the file tree, search, folder navigation, upload/download, Copy/Paste and delete actions using injected host/storage functions. It must not bypass workspace path validation.

`studio/workspace-documents.mjs` owns:

- extension/classification helpers and default extension selection;
- `.fjson`, `.fjnice` and `.fjdata` validation/dispatch;
- `.fjapp` envelope validation and serialization (currently `format: 'fjson.app'`, `version: 1`, language and source);
- tab assignment via `associateWorkspaceTab()`.

Typical flow:

```text
Explorer filename → workspaceRead(path)
   → readWorkspaceDocument(path)
   → validate/compile as required
   → addTab()/associateWorkspaceTab()
   → activateTab()

Editor Save Workspace → serializeWorkspaceTab(tab)
   → workspaceWrite(path, content, tab.workspacePrevious)
   → update previous contents, filename, dirty flag
```

Workspace-backed save is **not the same** as browser download. Preserve optimistic concurrency, document validation and the distinction between `workspacePath` and `filename`.

## 8. Persistence and session recovery

### Preferences

`studio/settings-persistence.mjs`: versioned settings key `fjson-studio-settings-v1`; compatible legacy theme key `fjson-theme`. Stores only UI preferences: theme, upper/lower pane counts, font size, formatting width and splitter ratios. Invalid data or unavailable storage falls back safely; it does **not** store editor source buffers, prompts or API keys.

### Opt-in editor recovery

`studio/session-recovery.mjs` provides `makeRecoverySnapshot`, `parseRecoverySnapshot` and `createSessionRecoveryStore`.

Recovery is explicitly controlled in **Settings → Session Recovery** (Save, Restore, Delete). Its own key is `fjson-studio-session-recovery-v1`. Important safeguards:

- Snapshot includes only `code` and `data` tabs, bounded to **24 editor tabs**, **32,768 characters per content field** and approximately **256 Ki characters overall**.
- No automatic source snapshot, no automatic restore and no saving of arbitrary runtime objects/LLM history/agent state.
- A restore **adds unsaved copies**, clears their Workspace association, and never overwrites an existing file.
- Restore confirmation and explicit user save are still required; previously open tabs remain open.
- In the current host, a snapshot can be restored at most once per running Studio session.

**Outstanding coverage:** add a dedicated end-to-end browser test for Save → Reload → Restore → Delete; current module tests cover the snapshot codec extensively.

## 9. Apps, workers, and security boundaries

### App registry

`studioApps` in the host records built-in and user-installed Apps. `launchStudioApp(id)` looks up a registered App, honors singleton behavior and creates/activates the correct tab. Built-in scientific examples and handbook Apps use a declarative FJSON App model; user installations are persisted under a separate OPFS directory (`fjson-studio-apps`) when supported.

The trusted App Manager presentation resides in `studio/app-manager-view.mjs`. Opening, source editing, exporting and removal delegate to **host-provided** callbacks. Confirmation does not grant filesystem access to user code.

### User App contract

The host and Worker require appropriately shaped App definitions, including `id`, `name`, `version`, `permissions: []`, an initial state, and `view(state)` / `update(state,event)`. Source and UI-tree complexity are bounded. The Worker accepts `init` and `event` requests and returns either a bounded `tree` or `error` with the request `id`.

`studio/app-worker-transport.mjs` handles:

- module Worker creation or Blob-based inline Worker (offline standalone);
- serial request IDs and **one outstanding request at a time**;
- late/mismatched response rejection and basic shape checks;
- **10-second** computation timeout, stop/restart/dispose and worker failures.

The rendered tree is also checked with the host's App view/data validators before painting it as **host-created DOM**. A synchronous fallback exists where browser Workers are unavailable (not equivalent isolation; do not loosen validation for it). Do not use `eval` or expose arbitrary DOM/network/OPFS command calls from App source.

### Limits and open audits

Current App source limit is **32,768 characters**; App/data and UI trees have depth and complexity caps. The host and Worker still duplicate parts of App data/view validation. Before extending the protocol, consolidate/compare the schemas and regression-test both sides.

**Security rule:** treat App JSON responses and rendered text as untrusted. Do not turn them into HTML with `innerHTML` or let them dispatch arbitrary privileged Studio actions.

## 10. Scientific apps, J/PDE, WebAssembly, and WebGPU

`web/app.mjs` still contains the numerical execution and much of the UI for:

- **J 2D Diffusion Lab:** Interpreter, WASM FP64/SIMD and WebGPU FP32 with fallback and backend comparison.
- **J 1D PDE labs:** Diffusion, Burgers and KdV. The form controls and stability/CFL limits have been extracted into `studio/j-pde-controls.mjs` (PR #89).
- **Function Explorer** and science plots with bounded SVG/canvas rendering.

Useful implementation families: `compiler/wasm/compiler.mjs`, `compiler/wasm/stencil.mjs`, `compiler/wasm/stencil-gpu.mjs`, `compiler/wasm/j-auto.mjs`, `compiler/array/tensor-ir.mjs` and `compiler/array/stencil.mjs`.

The Interpreter is the reference path when comparing numerical backends. Backend outputs may differ in precision (notably GPU FP32 vs WASM FP64). Test numeric tolerances and explicit fallback reasons. WebGPU may have **no adapter** in CI; a skipped GPU job is not evidence that GPU execution passed.

**Incomplete refactoring:** PDE runners, shader/pipeline/device lifetime, plots, and shared backend selection still live largely in the host. Do not claim that `studio/j-pde-controls.mjs` is a complete solver or that S4's execution facade exists.

## 11. LLM and agent panels

The local LLM panel and inspector (`makeLlmView()`) and agent panel (`makeAgentView()`) currently remain substantial functions inside `web/app.mjs`.

- LLM panel state includes model/weights, tokenizer, inference configuration, generation history and optional GPU arena/decoder handles.
- Agent panel manages requests, tool flows, proposals and approval for privileged persistent actions.
- `studio/agent-harness.mjs` provides a deterministic simulation and its policy editor. The optional `harness_simulate` tool uses a user-selected policy snapshot. It accesses simulated resources only. Audit entries omit record contents. This model does not check arbitrary FJSON programs or prove noninterference. Existing workspace tools retain their separate permissions.
- Real resource mode is opt-in and exclusively exposes `resource_call`. A user-edited policy grants exact private OPFS workspace paths for reading or create-only writes, and exact HTTPS URLs for GET. No redirects, ambient credentials or referrer are sent. Responses and writes are byte-limited, GETs time out after 10 seconds, and calls are limited per send. Audit entries omit content. The policy is fixed for the conversation and changes require a new conversation.
- Tool results and the grant list are sent to the configured model endpoint. Use only data suitable for that endpoint. Browser CORS and secure-context restrictions apply. This is a host capability gate, without Lean verification or information-flow guarantees.
- SQLite adds named, parameterized read-only queries in a disposable Worker using bundled sql.js 1.13.0. The user selects a workspace database or supplies setup SQL. The database is read as a bounded snapshot; no changes are persisted. Query definitions and setup SQL stay on the host. Query names are shared with the model.
- The worker is terminated after five seconds or on abort. Row and response limits apply. See [SQLite resource guide](studio/SQLITE-RESOURCE.md) for policy and limitations. The standalone embeds the SQLite WASM bytes and worker source for offline use.
- The standalone builder inlines the harness module. Test it with `node studio/test-agent-harness.mjs`, `node studio/test-agent-resources.mjs` and `node studio/test-sqlite-resource.mjs`, plus the offline Chromium suite.
- Lifecycle must dispose/abort resources when tabs close; do not persist API keys inadvertently.
- GPU resources and backend selection are not safe to move wholesale without explicit budgets, lost-device handling and CPU reference tests.

These are priorities for S5 feature-level extraction; they are **not** yet cleanly isolated plugin modules.

## 12. Modular website and offline standalone build

Two supported delivery modes must remain functionally consistent:

1. **Modular browser Studio:** `web/index.html` loads `web/app.mjs` plus imported ES modules.
2. **Standalone offline Studio:** run `node web/build-standalone.mjs`; the builder reads editable HTML/CSS and a list of JS modules, replaces ES imports/exports with inlined wrappers and embeds an App Worker source string. The generated HTML works without a network connection under `file://`, subject to browser-origin restrictions for OPFS and similar APIs.

**Present technical debt:** the standalone generator uses a **regex/string-based module assembler**. Every newly imported Studio module usually needs corresponding `read(...)`, inline wrapper, import removal, validation and output-template changes in `web/build-standalone.mjs`.

The builder also has explicit protections against embedded closing `</script>`/`</style>` tags. Preserve them. Prefer a validated bundler only after a separate PR proves Worker isolation, file-scheme operation, size and test parity.

CI builds the standalone and publishes **`dist/web/fjson-studio.html`**, with the generated `web/fjson-studio.html` as an intermediate artifact. A checked-in standalone file may lag current source; do not edit the checked-in generated artifact as the only change. Inspect current build scripts before changing publication behavior.

## 13. Testing, CI, and release procedure

### Useful local commands

Run from the repository root (Node 24 is used by CI):

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
node js/test-studio-languages.mjs
node js/test-studio-tab-lifecycle.mjs
node js/test-studio-workspace-service.mjs
node js/test-studio-workspace-documents.mjs
node js/test-studio-app-worker-transport.mjs
node js/test-studio-session-recovery.mjs
node js/test-studio-app-manager-view.mjs
node js/test-studio-j-pde-controls.mjs
node scripts/studio-inventory.mjs
```

Additional tests live under `js/`, `compiler/wasm/`, `web/`, `handbook/`, `dialects/` and Python `tests/`. Use the complete `.github/workflows/studio-pages.yml` as the **authoritative** list of checks, not just this subset.

Browser CI runs Playwright/Chromium, notably `web/test-offline.py`, `web/test-studio-frontends.py`, `web/test-handbook-apps.py` and `web/test-gpu.py` where adapters are available. The Pages workflow assembles site, handbook, source ZIP and offline HTML; Pages deployment is limited to `main`, whereas PRs run build/tests.

### Mandatory Help → About rule

**Every Studio PR, including refactors, must review Help → About** in `web/index.html` for:

1. Studio version, release date, release notes, and GitHub/documentation links.
2. Whether the change justifies a new visible note/version; an internal extraction may instead record “About reviewed; no user-visible release changes”.
3. Core version label **0.3**; never bump it as part of Studio work.
4. Regenerated standalone and relevant tests when About content changes.

Follow `AGENTS.md` and `.agents/skills/fjson-studio-about/SKILL.md`. **Current About metadata may lag newer PRs; inspect it rather than assuming it is current.**

### Studio-only GitHub release (separate from PyPI)

The existing `.github/workflows/release.yml` publishes the **Python distribution** on tags of the form `v*`; it checks the package version in `pyproject.toml`, builds a Studio HTML alongside the Python artifacts, and has a PyPI publication job. **Do not tag a Studio-only release as `v*` or bump `pyproject.toml` just to publish a Studio fix.**

Studio **0.5.1** has its own one-shot, independently tagged workflow `.github/workflows/release-studio-0.5.1.yml`. When `releases/studio-v0.5.1.md` is merged to `main`, it builds and tests the offline Studio, runs real Chromium offline/modular browser regressions, and uses GitHub CLI to create **`studio-v0.5.1`** with `FJ-Studio.html`, `LICENSE.txt`, and `SHA256SUMS`. It does not publish Python packages. Future Studio-only releases should use new versioned release notes/workflow triggers (or generalize this one-shot workflow safely) and the `studio-v*` tag namespace.

**Release is complete only after the release workflow succeeds and the tag/release assets are visible on GitHub**, not merely after a PR or green Studio CI.

### PR completion gate

Implement one bounded slice on a fresh branch; add focused unit regression tests and browser/offline parity tests. Record PR/CI evidence and **About review** in `PLAN.md`. A successful Node unit test is not a green merge gate if Chromium failed or is still running. Do not claim a milestone complete until the PR is merged and all required CI passed.

## 14. How to implement changes safely

**Example A — add a new Studio command.** Keep its handler in trusted Studio, register a validated ID through `createStudioCommandRegistry()`, attach the click handler, and add tests. Never expose the registry to App `update` handlers.

**Example B — add a new frontend.** Implement compiler/diagnostic behavior in `studio/`, register it through `studio/languages.mjs` and propagate tab/editor/file type support. Test JSON/FJ@nice/FJScript compatibility, Worker behavior and standalone bundling. Do not touch frozen Core 0.3.

**Example C — add a Workspace document type.** Update `studio/workspace-documents.mjs` classification/codec and `studio/workspace-explorer.mjs` UI only as required. Preserve path/size/optimistic-write checks in `studio/workspace-service.mjs`. Test corrupted data, conflicts, and round-trip semantics.

**Example D — extract a large view.** Move presentation and input validation into a `studio/*-view.mjs` or controller with explicit `createElement`, callbacks and data dependencies. Keep privileged operations in the trusted shell. Wire through `makeView()`/`renderSpecialTabView()` and `web/build-standalone.mjs`; add fake-DOM and actual browser tests. Maintain tab disposal and identity.

**Example E — add a numerical backend.** First define supported AST/shape/precision limits and an explicit fallback/error policy; benchmark and compare against Interpreter fixtures. Keep GPU resource ownership and Worker capabilities explicit; do not silently substitute a backend without reporting it.

Before starting any change, inspect `PLAN.md`, `AGENTS.md`, the affected source, existing tests, `web/build-standalone.mjs`, and the latest merged PR/CI state. Every PR needs an honest About-review outcome.

## 15. Known architectural debt and the next steps

The following are **not yet done** as of this handbook's reconciliation:

1. **Large host file:** `web/app.mjs` remains around **2,485 lines**; extracting modules has improved separation but the 100–250-line bootstrap target in `PLAN.md` has not been reached.
2. **J/PDE runners:** control forms are modular, but Interpreter/WASM/GPU solvers, pipeline/cache/device management and plotting still need dedicated host services and test seams.
3. **LLM/agent features:** large view/runtime functions and their state/resources remain in `app.mjs`.
4. **App validation:** shared schema and permission audit between host and Worker are not finished.
5. **Session recovery:** end-to-end Save/Reload/Restore/Delete browser coverage remains desirable.
6. **Offline bundler:** regex-based import removal is fragile and needs a dedicated bundler decision/verification.
7. **About/release hygiene:** mandatory from PR #90 onward; still must be applied on every feature/release PR.
8. **S4 execution facade:** not yet implemented; no single unified interpreter/WASM/WebGPU dispatch contract.
9. **S5 feature registry/lifecycle:** only parts have been modularized; not a completed plugin architecture.
10. **Measurement:** compare bundle size/startup, numerical accuracy and backend fallback behavior before declaring S3–S6 complete.

Consult `PLAN.md` for the actual active milestone and its merge gate. This handbook deliberately avoids asserting that all S3/S5 work is finished.

## 16. Quick navigation / symbols

| Task / question | Start at |
| --- | --- |
| Where does Studio start? | `web/index.html`, `web/app.mjs` |
| Which frontend compiles this text? | `studio/languages.mjs`, `studio/fjnice.mjs`, `studio/fjscript.mjs`, `studio/fjr.mjs` |
| Where is the frozen interpreter? | `js/fjson.mjs` |
| Where is an editor tab created/closed? | `addTab()`, `closeTab()` in `web/app.mjs`; `studio/tab-lifecycle.mjs` |
| Where is a pane drawn? | `makeView()` in `web/app.mjs`, `studio/view-shell.mjs` |
| Who owns menu commands? | `studio/commands.mjs` plus host wiring |
| How does Workspace store files? | `studio/workspace-service.mjs` |
| Why was a save rejected? | Optimistic-write checks in `workspaceWrite()` |
| Where is the file tree? | `studio/workspace-explorer.mjs` |
| Who handles .fjapp formats? | `studio/workspace-documents.mjs` |
| Where do layout preferences live? | `studio/settings-persistence.mjs` |
| How are tabs recovered? | `studio/session-recovery.mjs` and Settings handlers |
| How is an App sandboxed? | `web/app-worker.mjs`, `studio/app-worker-transport.mjs`, host validators |
| Where is the App Manager? | `studio/app-manager-view.mjs` |
| Where are J/PDE form/CFL checks? | `studio/j-pde-controls.mjs` |
| Where are J/PDE numerical runners now? | `makeJDiffusionLabView()`, `makeJPdeLabView()` in `web/app.mjs` |
| Where are LLM and agent panels? | `makeLlmView()`, `makeAgentView()` in `web/app.mjs` |
| How is standalone generated? | `web/build-standalone.mjs` |
| Which tests are required? | `.github/workflows/studio-pages.yml` |
| Where are version notes edited? | `web/index.html` → `#about-panel` |
| Where is the next task decided? | `PLAN.md` |

---

**Maintenance rule:** update this handbook whenever responsibilities, entry points, protocols, security boundaries, build mechanics or module locations change. For each Studio PR, independently review **Help → About** as mandated by `AGENTS.md`. Keep documented behavior aligned with actual source and passing CI; Core remains **0.3**.


### fjR R02a lowering note (unreleased)

`studio/fjr.mjs` now includes bounded source-to-Core lowering for complete programs with lexical `<-` shadow bindings and one-shot eager function calls. A function definition captures compiler-generated lexical binding IDs; no R mutable environment is modeled. It uses `@let` for assignments and `@letrec` for recursive definitions. Custom `%name%` infixes dispatch through user lexically bound binary functions. Terminal `return(...)` is just the final function expression; structured early return and `for`/`while` control tags are R02b. No changes to the interpreter, Studio host, Worker capability policy, or 0.3 core.

### fjR R02b1 while state-threading (unreleased)

The `while` translator is a pure frontend AST construction, not a privileged host loop. It snapshots all visible compiler-owned names as parameters of `@letrec` and returns a state vector `@list`; after loop completion, the code tab rebinds each value from `@get`. The generated form uses no new Core 0.3 primitives and runs through the existing `compileLanguage`/Interpreter pipeline; resource budgets and browser Worker capabilities are unchanged. Restricted to braced loops updating existing names, no nested loops, `break`, `next`, `for`, or conditional state changes. The compiler source and offline bundle are generated by the existing build, not a second VM.

## Development preview — fjson@extend and iFJNice

The extend editor uses the shared FJNice parser and canonical FJSON runtime.
Both FJ@nice parsers lower `.with.` to `@let` with ordered bindings.
Constructor syntax `(x,y) => {field := expression}` lowers to a closure
returning a record of the bound fields. Indexed calls such as `@p["norm"]`
lower to `@apply` and `@get`. No Core primitives are added.
Both FJ@nice parsers lower `.with.` to `@let` with ordered bindings.
The JavaScript parser also accepts it in the extend editor and terminal.
Prefix calls and pipe stages lower to existing core forms. The formatter
preserves the tree using the existing core escape when necessary.

The lower tab strip hosts closeable Terminal sessions created through New.
Each has a
working directory, input history and an in-memory filesystem seeded with
examples/hello.fjnice. Commands are registered as Studio native functions
when a terminal executes. They share the interpreter and definitions with
the editors. The virtual files last until the terminal is closed or Studio
is reloaded. They do not grant access to operating-system files. Command
names are installed into the shared interpreter on terminal execution.

The standalone build embeds the same UI and parser. Filesystem persistence,
Python parser parity and full shell cancellation remain future work.

### Extend format menu

The Format menu routes Convert to fj@extend through `convertLanguage`
and opens a new code tab. Format-fj@extend calls `formatLanguage` for the
active extend tab in place. Both use the shared language boundary.

### Computed pipe targets

The JavaScript and Python FJNice parsers accept `value | (expression)`.
The expression must evaluate to a unary callable. The generated tree
uses `@apply` and `@list` with the input value as its sole argument.
Existing named pipe targets and their placeholder handling are unchanged.

### Qualified module references
Studio calls `ModuleLoader.loadReferenced` before editor and terminal
evaluation. It loads registered modules on first use and skips quoted data.
Unknown namespaces retain the normal resolution error.

### Indexed function application

Both FJ@nice parsers lower `p["f"](x)` and `x | p["f"]` to
`@apply` with an `@get` target. An adjacent argument list calls
the indexed value. Parenthesized computed pipe targets remain supported.

### FJ@nice formatting

The format menu calls `formatLanguage` and `formatNice`. Token-based
formatting preserves constructor syntax and prefix argument spacing.
The formatter checks the translated tree before returning the result.

### Recursive FJ@nice objects and with alias

Both frontends lower `body ~ {bindings}` identically to `body .with. {bindings}`.
The low precedence and sequential `@let` semantics are unchanged.
Constructor fields are reserved before parsing and lowered to `@letrec`.
An identity field matching a constructor parameter, such as `x := x`,
exports the parameter directly and is omitted from the recursive bindings.
Other initializers follow the runtime's sequential initialization rules.
No interpreter primitives are added.
