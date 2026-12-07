# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online and download

After a successful Pages deployment: [Open Studio](https://jamitzky.github.io/fjson/web/) · [Standalone HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Download page](https://jamitzky.github.io/fjson/).

The [design manifest](DESIGN-MANIFEST.md) requires one offline HTML file without host capabilities for FJ@ programs. [GitHub Actions](../.github/workflows/studio-pages.yml) rebuilds the IDE from modular sources, tests the interpreter, modules, examples and IDE, and opens an isolated copy in Chromium with networking disabled. Only successful main builds are deployed. The artifact `fjson-studio-offline` includes the HTML, license and matching source ZIP. Select GitHub Actions as Source in [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON and fjnice

**New** offers six tab types: `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`. Narrow screens display one tab; wider screens display one side-by-side pane per 420 CSS pixels, limited by the number of open tabs. Results always remain in one panel below. From 1100 CSS pixels, live global definitions appear alongside results. The horizontal divider and vertical dividers between panes (including results/definitions) are adjustable by pointer or arrow keys. The single menu row starts with Run, followed by File, New, Format, Misc and Help. Layout offers Auto and 1–12 windows, limited by available width and open tabs. Format offers fjson2fjnice, fjnice2fjson, format-fjson and format-fjnice with compact formatting (88-character target by default). File offers Load, Save, Load data and Save data. Help contains Examples, Shell snippets, Tutorials, Doku and Handbook. Misc contains Settings (font size, format width, reset pane widths), Reset session and Dark/Light theme. Load data targets the active data tab or a new one; Save data uses the active or most recently used data tab. **Run** (Ctrl/⌘+Enter) executes the active code or shell tab; in a data tab it validates and binds JSON without evaluating it. The initial tabs are fjson, json-data and fjson-shell. All tabs share one interpreter session. The first data tab is bound to `@data`, subsequent tabs to `@data2`, `@data3`, etc. Closing a data tab removes its binding. All open data tabs are rebound before program execution. Format formats the active tab; the conversion buttons open a new code or shell tab. Open/Save use the active tab type; `.fjn` and `.fjnice` contain fjnice, data remains JSON. Ctrl/⌘+S saves the active tab. Reset clears the interpreter and output. File operations happen in the browser UI, not via FJ@ host capabilities.

The 73 original FJSON lessons and 72 fjnice examples, 43 tutorial steps, 11 shell snippets, searchable documentation (Doku) and handbook (Handbuch) remain available offline. Shell snippets load into a shell tab without executing. Examples may replace `@data` with the Fred or reference dataset. The shared registry and Python compiler are described in the [fjnice guide](../studio/README.md). Core 0.3 is unchanged.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

## Source files and development

[index.html](index.html), [app.mjs](app.mjs), [showcase.mjs](showcase.mjs), [tutorial.mjs](tutorial.mjs) and [style.css](style.css) form the modular version, using [../js/fjson.mjs](../js/fjson.mjs). Regenerate the standalone file after changes:

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

To use the modular version and [browser test page](../js/browser-test.html), start a server from the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/web/ or http://localhost:8000/js/browser-test.html. The single file does not need this server. Evaluation is local in the browser; the IDE grants FJ@ programs no file, process or network capabilities. The current IDE and tutorial are in German; this file translates the documentation only.

**Run | File | New | Format | Misc | Help** is the menu order. Layout is under Misc. FJ@nice supports mathematical operators `+ - * / ^`, comparisons, named dyads `.op.`, `let({bindings}, body)` and `letrec({bindings}, body)`. The library provides `type` and binary `dispatch` with exact signatures and wildcards. Legacy arithmetic dot aliases remain valid. See the [syntax guide](../studio/README.md).
