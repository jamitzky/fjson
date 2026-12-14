# Studio Language API (S2)

The pure frontend boundary lives at `studio/languages.mjs`, independent of the UI,
Worker lifecycle, JavaScript host evaluation and backend choice. It produces only the
canonical FJSON Core **0.3** AST. No Core semantics have changed.

```js
import { languages } from '../studio/languages.mjs';

languages.list(); // fjson, fjnice, fjscript; labels and file extensions
const ast = languages.compile('fjscript', 'let x = 20; x = x + 22; x;');
const json = languages.convert('fjnice', 'fjson', '20+22');
const nice = languages.convert('fjson', 'fjnice', '["@plus",20,22]');
const formatted = languages.format('fjnice', '20+22', {width: 88});
const diagnostics = languages.getDiagnostics('fjson', '[1,]');
```

Compiler aliases accepted for existing Studio code: `json`, `nice`,
`script`, and `fjs`. Public canonical identifiers are `fjson`,
`fjnice` and `fjscript`. FJ@nice may receive a dialect operator map in
`{operators}`; formatting may receive `{width}`.

Compilation is strictly parse/translate only. Evaluation remains the
responsibility of the existing interpreter and its resource budget,
independently selected by the execution backend. This is a **frontend registry,
not a new runtime or capability escalation path**.

Formatting currently supports FJSON and FJ@nice only. Conversion to FJScript
is deliberately rejected rather than silently pretending to reverse
compile canonical AST back into imperative statements.

## Integration and distribution

Both `web/app.mjs` and `web/app-worker.mjs` now call the same frontend
for user-app evaluation, editor execution and related paths. The current
single-file builder embeds the same module code as a lexical closure in
both main and Worker scripts so that `file://` remains possible without
network resources. This is an interim bridge until a bundler replacement
is separately validated. Do not remove the Worker sandbox or introduce
dynamic host evaluation.

## Checks

```sh
node js/test-studio-languages.mjs
node scripts/studio-inventory.mjs
# full Studio CI builds the standalone and runs web/test-offline.py
# and web/test-studio-frontends.py under Playwright/Chromium.
```

S2 completion requires green CI on the actual PR head plus review/merge.
