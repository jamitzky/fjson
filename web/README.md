# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online und Download

Nach erfolgreichem Pages-Deployment: [Studio öffnen](https://jamitzky.github.io/fjson/web/) · [Standalone-HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Startseite mit Download](https://jamitzky.github.io/fjson/).

[Design-Manifest](DESIGN-MANIFEST.md): **eine HTML-Datei**, offline, ohne Host-Capabilities für FJ@-Programme. [GitHub Actions](../.github/workflows/studio-pages.yml) regeneriert die HTML-Datei aus dem modularen Quellcode, prüft Interpreter, Module, Beispiele und IDE, testet mit Chromium die isolierte Datei bei deaktiviertem Netz und publiziert ausschließlich erfolgreiche Builds von `main`. Das Artefakt `fjson-studio-offline` enthält die HTML-Datei, Lizenz und passenden Quellcode-ZIP. Unter [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) muss GitHub Actions als Source ausgewählt werden.

## Ein Tab-Arbeitsbereich für alle Eingaben

**New** bietet diese sechs Typen:

| Typ | Bedeutung |
| --- | --- |
| json-data | JSON-Daten, keine Ausführung von FJSON-Ausdrücken |
| fjson | FJSON-Programm |
| fjnice | Programm in lesbarer Syntax |
| fjson-shell | FJSON-Ausdruck für interaktive Arbeit |
| fjnice-shell | Interaktiver fjnice-Ausdruck |
| Doku | Durchsuchbare Funktionsreferenz und Handbuch (nur lesbar) |

Beim Start gibt es einen fjson-, einen json-data- und einen fjson-shell-Tab.
Schmale Displays zeigen einen Tab, breitere Displays automatisch mehrere
nebeneinander (ein Arbeitsbereich je 420 CSS-Pixel, mindestens einer,
maximal so viele wie offene Tabs). Der aktive und zuletzt verwendete Tabs
haben Vorrang; die sichtbaren Tabs behalten ihre Reihenfolge. Fokus oder
Klick auf einen Arbeitsbereich aktiviert ihn. Darunter befindet sich genau
ein gemeinsames Ergebnisfenster. Ab 1100 CSS-Pixeln zeigt die rechte Spalte
die aktuellen globalen Definitionen: Variablen, Closures, Datenbindungen
und zusätzliche Modulnamen, ohne unveränderte Standardfunktionen. Die Liste
wird nach Ausführungen (auch bei Fehlern), Tab-Schließen und Reset aktualisiert.
Der waagerechte und die senkrechten Trenner lassen sich ziehen oder mit den Pfeiltasten bedienen.

**Run** (Strg/⌘+Enter) wertet den aktiven Code- oder Shell-Tab aus.
Im nur lesbaren Doku-Tab sind Run und Datei-/Formatierungsaktionen deaktiviert.
Ein aktiver json-data-Tab wird stattdessen validiert, gebunden und als
Datenwert im Ergebnisfenster angezeigt. Der erste Daten-Tab heißt in
Programmen `@data`, weitere `@data2`, `@data3` usw. Die Namen bleiben
beim Tab; Schließen entfernt die Bindung. Vor jedem Programm-/Shell-Aufruf
werden alle geöffneten Daten-Tabs validiert und neu gebunden.
Ungültige JSON-Daten blockieren die Auswertung.

## Menüleiste

Die Menüleiste steht vollständig in einer Zeile: **Run**, **File**, **New**, **Format**, **Misc**, **Help**. Misc enthält Compute, Settings und Reset session. Settings bündelt Layout Upper, Layout Lower, Appearance, Ausführungs-Backend, Schriftgröße, Formatbreite und das Zurücksetzen der Fensterbreiten. Layout Upper begrenzt die gleichzeitig sichtbaren Editor-Tabs auf 1–12; offene Tabs und verfügbare Breite können die tatsächliche Zahl reduzieren. Layout Lower zeigt 1–3 Bereiche aus Results, Info und HTML nebeneinander; der aktive Tab bestimmt das sichtbare Fenster. Das Theme wird lokal gespeichert, sofern der Browser dies erlaubt. Vertikale Trenner zwischen den oberen Fenstern sind per Maus, Touch oder Pfeiltasten verschiebbar. Tabs lassen sich in der oberen und unteren Leiste per Drag-and-drop umsortieren. Format bietet `fjson2fjnice`, `fjnice2fjson`, `format-fjson`, `format-fjnice`; kurze Ausdrücke bleiben kompakt, die Zielzeilenbreite ist standardmäßig 88. File bietet Load, Save, Load data und Save data. Load data lädt reines JSON in den aktiven Datentab oder öffnet einen neuen; Save data speichert den aktiven bzw. zuletzt verwendeten Datentab. Help bündelt Examples, Shell snippets, Tutorials, Doku und Handbook.

Der Workspace-Dateimanager zeigt Dateien und Verzeichnisse als aufklappbaren Baum. Dateien enthalten Änderungsdatum und Größe sowie Aktionen für Load, Copy, Download und Delete; kopierte Dateien lassen sich in jedem Verzeichnis einfügen. Die Suche findet auch Dateien in eingeklappten Unterverzeichnissen. Unterstützte Endungen sind `.fjson`, `.fjnice`, `.fjdata` und `.fjapp`.

Konvertierung öffnet einen neuen Tab; das Original bleibt erhalten. Strg/⌘+S speichert den aktiven Tab. Globale Definitionen bleiben über alle Tabs hinweg sichtbar. Reset session erstellt einen neuen Interpreter und leert die Ausgabe.

## Einzeldatei und Lernumgebung

[`fjson-studio.html`](fjson-studio.html) enthält Interpreter, Registry,
Compiler, IDE und CSS. Die Datei lokal im Browser öffnen; kein Server
oder Internet ist nötig.

**Help → Examples** enthält 73 ursprüngliche FJSON-Lektionen und
72 fjnice-Beispiele. **Shell snippets** lädt elf kurze Ausdrücke in einen
Shell-Tab, ohne sie sofort auszuführen. **Tutorials** führt durch 43 Schritte.
Die J-Beispiele laden das [J-Modul](../J_MODULE.md) bei der Ausführung.
Fred- und Referenzbeispiele laden ihren Datensatz in den `@data`-Tab
und ersetzen dessen Inhalt; andere Tabs bleiben erhalten.
**Doku** steht offline zur Verfügung. **Handbook** öffnet die aktuelle [Online-Ausgabe](https://jamitzky.github.io/fjson/handbook/) auf ausdrückliche Anforderung im Doku-Tab oder im Browser.

## Quelldateien und Entwicklung

Der File Explorer verwaltet Dateien im browserlokalen OPFS-Workspace. Die
Endungen `.fjson`, `.fjnice`, `.fjdata` und `.fjapp` öffnen jeweils einen
passenden Editor- oder Datentab. `.fjapp` enthält ein JSON-Paket mit
`format: "fjson.app"`, `version: 1`, `language` (`json` oder `nice`) und
`source` (die App-Definition). Ältere `.fjn`- und `.json`-Dateien bleiben
lesbar. Tabs können über **File → Save active to workspace** einer Datei
zugeordnet und anschließend gesammelt gespeichert werden.

[`index.html`](index.html), [`app.mjs`](app.mjs),
[`showcase.mjs`](showcase.mjs), [`tutorial.mjs`](tutorial.mjs) und
[`style.css`](style.css) sind die modulare Variante. Sie verwenden
[`../js/fjson.mjs`](../js/fjson.mjs). Nach Änderungen am Interpreter,
an der App oder am CSS wird die Einzeldatei neu erzeugt:

```powershell
node web/build-standalone.mjs
node js/test-pages.mjs
```

Für die modulare Variante und die
[Browser-Testseite](../js/browser-test.html) einen lokalen Server aus
dem Repository-Verzeichnis starten:

```powershell
python -m http.server 8000
```

Anschließend `http://localhost:8000/web/` beziehungsweise
`http://localhost:8000/js/browser-test.html` öffnen. Die Einzeldatei
braucht diesen Server nicht. Alle Auswertungen erfolgen lokal im Browser;
die IDE bietet keine Datei-, Prozess- oder Netzwerk-Capabilities für
fjson-Programme.

## Gemeinsame Bibliothek

Die gemeinsame [Function Registry](../fjson/function_registry.json) beschreibt 62 Kernformen und Bibliotheksfunktionen. Neue Beispiele verwenden berechenbare JSON-Objekte, `sum`, `product`, `at`, `fold1`, `textlength`, `divexact` und hygienische wiederholte Pipe-Platzhalter. Der Python-Compiler und die gemeinsamen 44 Konformitätsfälle sind in [studio/README.md](../studio/README.md) dokumentiert. Core 0.3 bleibt unverändert.

Mathematische Standardoperatoren, `let({bindings}, body)`, `letrec({bindings}, body)` und dyadischer Multiple Dispatch sind in beiden Compilern verfügbar; siehe [FJ@nice](../studio/README.md). Die alte Punktnotation bleibt gültig.

Die Syntax ist `let({x := 1, y := 2}, x+y)`. Deklarationsobjekte sind auch eigenständige Ausdrücke; normale JSON-Objekte bleiben Daten. 

## HTML preview

The lower HTML tab shows a constrained local JSON DOM preview. See [DOM module](DOM.md) for bindings, examples and security limits. External libraries and SQLite are not enabled.

Der untere Bereich hat drei feste Tabs **Results | Info | HTML**. Info zeigt globale Definitionen auf jeder Bildschirmgröße. HTML ist eine gemeinsame Vorschau, kein oberer Editor-Tab. `render@dom` schaltet automatisch zur Vorschau; der aktive Editor bleibt unverändert. Der horizontale Trenner ist weiterhin verschiebbar.

## Mathematical dialects

FJ@nice code tabs offer a collapsible Mathematical dialect panel. Select one of the bundled profiles, insert its symbols via buttons, or edit and import a custom profile as JSON text and export it separately. The selected profile is used for Run, formatting, file validation and conversion; converted tabs retain the profile. Modules are loaded on Run, including after Reset. Qualified imports share the existing interpreter; profile syntax does not isolate global values. No additional capabilities are granted. The standalone embeds the small profile and module catalog, not the online Handbook. Custom profiles are session-local and can only reference bundled modules. See [dialects](../dialects/README.md).

The Algebra Registry is embedded in the Studio build and used for operator hover descriptions only. Properties are idealized and conditional; they do not enable AST rewriting or alter Core semantics.

## Help: Handbook · Examples · Reference

The Help menu now provides an online Handbook reader, **Examples** (Programs, Tutorials and Shell snippets) and an offline **Reference** tab. Reference groups Core and standard-library functions, J functions, dialect functions, live WASM/DOM bindings, FJ@nice syntax and Unicode operator profiles. Each entry links to an existing Handbook anchor. Callable examples are labeled separately from argument schemas; imported modules and host capabilities are not implicitly available. The catalog is source-validated with `node web/test-reference.mjs`.

### FJSON/J heat stencil SIMD

Studio Auto uses WASM f64x2 for eligible literal heatStep2d@j calls on SIMD
engines when width is at least four. Edges and odd tails use scalar FP64.
The scalar kernel remains available on older engines. Compare both paths
with `node benchmarks/diffusion-wasm.mjs 128 30` and the same command with
`--simd`. Check the reported backend and maxError. Timing includes tensor
copies and finite-value checks.

The compiled runner also exposes `runSteps(tensor, alpha, {steps, value})`.
It alternates source and destination bases in WASM linear memory, so a sequence
of time steps crosses the JS/WASM boundary once and copies only the final grid.
The diffusion benchmark reports this path as `wasmMultiStepMs` alongside the
repeated single-step API. Both timings include the input and final output copy.

In Studio Settings, select **WebGPU stencil → WASM fallback** to run eligible
literal `heatStep2d@j` calls through the experimental FP32 WGSL kernel. The
runner caches the compiled pipeline and falls back to WASM or the interpreter
when GPU execution cannot run. Auto mode continues to select WASM SIMD or the
interpreter. Use HTTPS or localhost for WebGPU access.

Open **Apps → FJSON/J Diffusion Lab** to change grid size, step count, alpha and
boundary conditions, then run one backend or compare interpreter, WASM and
WebGPU with the maximum absolute error reported against the FJSON/J reference.
The source example is `scripts/j-diffusion.fjsonl`; run
`node scripts/run-j-diffusion.mjs 12 24` to compare its FJSON/J calculation to
the WASM FP64 multi-step kernel. The Node runner reports the result and exits
with an error code if the values diverge.

### Format und fjson@extend

**Format → Convert to fj@extend** übersetzt den aktiven Code über den
FJSON-Syntaxbaum in einen neuen `.fjext`-Tab. Das Original bleibt erhalten.
Für FJSON, FJ@nice, fjR und FJScript stehen die jeweiligen Übersetzer zur
Verfügung. Aus Daten-Tabs erfolgt keine Codekonvertierung.

**Format → format-fj@extend** formatiert den aktiven Extend-Tab direkt.
Der Formatter erhält den Syntaxbaum und verwendet bei Bedarf die
`core(...)`-Schreibweise für nicht direkt darstellbare Formen.

```text
@let {inc: (@function [x] (@plus x 1))} (@inc 41)
```

Der Menüpunkt **Convert to FJSON** und **Convert to FJ@nice** kann auch
aus einem Extend-Tab verwendet werden.
