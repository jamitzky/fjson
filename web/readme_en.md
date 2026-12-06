# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online and download

After a successful Pages deployment: [Open Studio](https://jamitzky.github.io/fjson/web/) · [Standalone HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Download page](https://jamitzky.github.io/fjson/).

The [design manifest](DESIGN-MANIFEST.md) requires one offline HTML file without host capabilities for FJ@ programs. [GitHub Actions](../.github/workflows/studio-pages.yml) rebuilds the IDE from modular sources, tests the interpreter, modules, examples and IDE, and opens an isolated copy in Chromium with networking disabled. Only successful main builds are deployed. The artifact `fjson-studio-offline` includes the HTML, license and matching source ZIP. Select GitHub Actions as Source in [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON and fjnice

Create code tabs with **＋ FJSON** or **＋ fjnice**, and data tabs with **＋ Daten**. Both syntaxes share the same interpreter session. The shell has its own language selector. **Formatieren** formats the selected source; **FJSON → fjnice** and **fjnice → FJSON** translate into a new tab, preserving the original. Files ending in `.fjn` or `.fjnice` contain fjnice; data files remain JSON.

Below 800 CSS pixels, code, data, shell and output are stacked vertically on a scrollable page. **Doku** and **Handbuch** provide searchable documentation and a handbook offline.

The 73 original FJSON lessons are supplemented by 59 fjnice examples, including computed JSON objects, pipelines and self-description. The 43 tutorial steps and 11 shell snippets remain.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

The shared [function registry](../fjson/function_registry.json) describes 59 core forms and library functions. `doku()`, `doku("map")` and `doku("suche", "liste")` work in both runtimes. New library functions include `sum`, `product`, `at`, `fold1`, `textlength` and `divexact`. The Python compiler and 44 common conformance cases are documented in the [fjnice guide](../studio/README.md). Core 0.3 is unchanged; registry metadata is not a capability grant or formal proof.

## Single file for offline use

[fjson-studio.html](fjson-studio.html) contains the entire JavaScript interpreter, IDE and CSS. Download this single file and open it locally in your browser. No server or internet connection is required.

The workspace opens with code on the left and data on the right, both visible at once, with a draggable divider. Code tabs change only the left editor; data tabs change only the right. Run evaluates the visible code with all open data tabs. Open and Save apply to the most recently selected tab.

The initial tabs are Input and Data (Daten). The ＋ FJSON, ＋ fjnice and ＋ Daten buttons create additional tabs. The first data tab is available as `@data`, subsequent ones as `@data2`, `@data3`, etc. Names remain attached to their tabs; closing a tab removes its binding. Paste data or load a local JSON file. All open data tabs are rebound on each execution.

For data `{"answer": 41}`, run:

```json
["@plus", ["@get", "@data", "answer"], 1]
```

The result is 42. `@get` reads an object key or array index; `@length` counts entries. Invalid JSON data stops execution with an error. Syntax highlighting distinguishes identifiers, strings, numbers and JSON punctuation.

Use `@matcho`, `@membero` and `@patho` to query nested data. The examples in [LOGIC_JSON.md](../LOGIC_JSON.md) work with data loaded into the `@data` tab.

The Examples (Beispiele) menu contains 73 lessons in eight expandable categories: JSON basics, functions, control flow, arithmetic, ranges and lists, logic, graph queries and J composition. Shell-Snippets inserts eleven short expressions without executing them. Tutorial guides you through 43 steps on basics, functions, data, relational queries, graphs, modules and J function composition. Each step explains the topic, offers navigation and can load and execute its example. The texts are embedded offline.

J examples load the [J library](../J_MODULE.md) into the shared session when executed, including after a session reset. [SHOWCASE.md](../SHOWCASE.md) explains the arithmetic and list operations. Longer examples include an executable `@kommentar` declaration. Simple lists and objects occupy one line; nested expressions are indented.

Fred and reference examples automatically load their datasets into `@data`. [fred.json](../examples/fred.json) and [graph_refs.json](../examples/graph_refs.json) are embedded in the offline HTML. Save previous changes to the data tab first if necessary.

Run Code (Code ausführen) or Ctrl/⌘+Enter executes the code on the left with data on the right. The shell at bottom left has its own Run button and Ctrl/⌘+Enter shortcut. Results and errors appear at bottom right. The lower horizontal divider adjusts height; the vertical divider adjusts shell/result widths. Both can be dragged or operated with arrow keys. The toolbar opens a local JSON file in the active tab, saves that tab to a file and resets the interpreter session. Ctrl/⌘+S also saves the active tab. Global declarations persist until reset. File open/save happens through the browser UI; FJ@ programs do not gain filesystem capabilities.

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
