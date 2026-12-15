# Repository instructions for coding agents

Read [PLAN.md](PLAN.md) before changing FJSON Studio. For current IDE internals, read [ide_programming_handbook.md](ide_programming_handbook.md) and update it whenever a module boundary, data flow, execution path or security rule changes. Respect the frozen FJSON Core **0.3**; Studio has an independent version number.

## Mandatory Studio change / release checklist

For **every PR that modifies FJSON Studio** (including internal refactors):

1. Review **Help → About** in `web/index.html` and ensure Studio version, release date, "Latest release notes", and relevant repository/documentation links are accurate for the proposed change. Update the About content when it is stale or affected, even if the change is primarily architectural. A shared version may remain unchanged for an unreleased development PR; never imply that unreleased work is already released.
2. Keep `web/index.html` as the editable About source. Regenerate the standalone HTML using `web/build-standalone.mjs` as required by the project's distribution workflow. Do **not** rely on manually editing only generated `web/fjson-studio.html` or `dist/web/fjson-studio.html`.
3. Never change or advertise a different **FJSON Core version**: it remains **0.3**. Studio versioning is independent; do not bump Studio blindly on every internal PR.
4. Include an **About reviewed/updated** line in the PR description and in `PLAN.md` progress notes; if no visible change is appropriate, say why.
5. Check version labels and release notes in the existing browser/Node smoke tests; update/add tests if About content or Studio version changes.
6. Merge only after the required CI (including offline Chromium parity) succeeds and the user authorized merging.

Detailed reusable checklist: [Studio About & Release skill](.agents/skills/fjson-studio-about/SKILL.md).
