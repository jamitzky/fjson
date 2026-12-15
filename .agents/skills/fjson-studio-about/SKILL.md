---
name: fjson-studio-about
description: Mandatory release hygiene for every FJSON Studio implementation or refactoring PR. Review Help → About, Studio version and date, release notes, links, Core 0.3, tests, and offline bundle.
---

# FJSON Studio: About & Release Hygiene

Use this checklist whenever a change touches Studio UI, services, execution, Apps, J/PDE labs, workers, persistence, the standalone builder, or user-facing behavior. Also use it for internal-only refactors: *review* About and record the result.

## Source of truth

- **Editable About dialog:** `web/index.html`, inside `#about-panel`.
- **Studio version:** `#studio-version`, independently versioned. Check any matching version text/date in the dialog.
- **Core version:** `#core-version` must stay **0.3** (frozen).
- **Release notes:** `#release-notes` must accurately describe the current intended Studio release, not promise unreleased features.
- **Standalone:** `web/build-standalone.mjs` generates `dist/web/fjson-studio.html` for offline `file://` testing. A checked-in `web/fjson-studio.html` may be generated/stale: don't edit it as the sole source.
- **Refactoring roadmap:** `PLAN.md`.

## For every Studio PR

1. Inspect About **before editing** and compare it with current code, release history, and the proposed change.
2. Make needed About changes in `web/index.html`. If an internal extraction doesn't merit a release-note entry, explicitly say **About reviewed; no user-visible release changes** in the PR and `PLAN.md`.
3. If changing a release version, update all matching version/date text and appropriate regression expectations. Do not conflate an internal PR with an actual release. Core stays **0.3**.
4. Include meaningful release-note descriptions for new user-visible features, bug fixes, and compatibility changes. Avoid false claims about GPU support or experimental features.
5. Check documentation and GitHub links in About; update only verified targets.
6. Build and test the standalone from the editable sources. Require Node and Chromium (including offline `file://`) checks.
7. Document the About review, version decision, CI run, PR and merge SHA in `PLAN.md`. Don't declare a milestone complete until CI and merge are confirmed.

## Merge checklist snippet

- [ ] Help → About reviewed (and updated if needed).
- [ ] Studio version/release date consistent; FJSON Core exactly **0.3**.
- [ ] Latest release notes and links accurate.
- [ ] Standalone generated from `web/index.html`; browser/offline parity verified.
- [ ] PR description and `PLAN.md` include About review outcome.
- [ ] Required CI green; merge explicitly authorized.

For a new chat or different agent, read this skill and `AGENTS.md` before making a Studio PR.
