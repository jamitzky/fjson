# fjson Studio — Distribution contract

The overarching language design principles are defined in the [FJ@ language manifesto](../MANIFEST.md).

This contract applies to the browser IDE, not the Python host adapter or the language specification.

- **One HTML file.** The complete IDE, interpreter, module loader, embedded libraries, canonical registry snapshot, fjnice compiler, examples, datasets, tutorial, compact function reference and CSS must be available as `fjson-studio.html`. Development remains modular; the build uses `web/build-standalone.mjs`.
- **Online handbook.** The full book is published separately at https://jamitzky.github.io/fjson/handbook/. Help opens a Doku tab with an external link and an explicit reader button; only that button creates a sandboxed frame. No handbook chapters are bundled and no automatic network request is made. FJ@ programs cannot invoke this UI action.
- **Offline first.** Opening the isolated HTML using `file://` must not require a web server, Node, Python, CDN, account, API key or network request. User-initiated local file open/save through browser UI is allowed.
- **Unified workspace.** Six upper tab types (including read-only documentation) use responsive side-by-side panes, one per 420 CSS pixels with at least one visible pane. The lower area has three permanent tabs: Results, Info (global definitions), and HTML (one persistent JSON DOM preview). Only one is visible at a time at every width. One toolbar Run action targets the focused upper executable tab; data tabs are validated and bound, never evaluated as programs. Rendering HTML selects its lower tab without stealing the editor.
- **Compact controls.** A single menu row starts with Run; File, New, Format, Misc and Help organize the remaining actions. Auto and manually selected pane counts respect available width. Upper vertical splitters and the horizontal output divider are keyboard- and pointer-adjustable. Formatting preserves the parsed expression. Light and dark themes are local UI preferences.
- **Single runtime.** The IDE uses the existing JS reference interpreter and module loader; no fork of language semantics for the website.
- **Default deny.** Publishing the IDE must not grant FJ@ programs filesystem, process or network capabilities. See [SECURITY.md](../SECURITY.md) for the broader host security model. The HTML preview is a host-provided, allowlisted JSON DOM adapter without arbitrary HTML, script, URLs or network access; see [DOM.md](DOM.md). The distribution contract is not a proof of interpreter isolation.
- **Reproducible distribution.** Build from the checked-out source, verify the generated registry against its canonical JSON source, run shared Python/JS fjnice conformance, module, example and IDE tests, audit the resulting single HTML and exercise it in an isolated offline Chromium session. Publish only successful main builds.
- **Open source.** The published ZIP provides the matching Git commit's sources, including the builder and license (GPL-3.0-only).

GitHub Pages is an optional distribution channel. The root landing page links to `web/fjson-studio.html` for download and `web/` for play; the latter is a byte-identical copy of the same single-file IDE, not a second implementation.
