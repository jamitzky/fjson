# fjson für JavaScript, TypeScript, Browser und Node

`fjson.mjs` ist eine eigenständige ESM-Referenzimplementierung des
[eingefrorenen Sprachkerns 0.3](../CORE.md) und der endlichen
[Logikbibliothek](../LOGIC.md). Dasselbe ES-Modul läuft in Node und modernen Browsern und importiert
`registry.mjs`, die aus der gemeinsamen JSON-Registry erzeugte Bibliotheksbeschreibung. `fjson.d.mts` liefert TypeScript-Deklarationen für diesen
JavaScript-Code; es gibt keine zweite, abweichende Laufzeit.

Die [JSON-Graphsicht](../GRAPH.md) ist ebenfalls in Python und JavaScript
implementiert. `@graph`, `@edgeo`, `@matcho`, `@record`, `@some`, `@nodeo`
und die einheitliche dreistellige Form von `@patho` sind in beiden Laufzeiten
verfügbar. `@patho` nimmt rohes JSON, eine Graphsicht oder einen Knoten als
Quelle entgegen.

## Node und TypeScript

Aus dem Repository-Verzeichnis:

```powershell
node js/test.mjs
node js/test-modules.mjs
node js/test-pages.mjs
node js/test-fjnice-shared.mjs
node js/sync-registry.mjs --check
node js/example.ts
```

Das TypeScript-Beispiel benutzt nur entfernbare Typannotationen und lief
hier direkt mit Node 24. Ein TypeScript-Compiler ist für die JavaScript-
Laufzeit nicht erforderlich. Projekte mit TypeScript können
`./js/fjson.mjs` importieren; `fjson.d.mts` beschreibt die öffentliche API.
Eine statische Typprüfung mit `tsc` wurde in dieser Umgebung nicht
ausgeführt, weil `tsc` nicht installiert ist.

```js
import { Interpreter } from './js/fjson.mjs';

const fjson = new Interpreter();
const result = fjson.eval([
  '@let',
  { '@inc': ['@function', ['@x'], ['@plus', '@x', 1]] },
  ['@inc', 41],
]);
console.log(result); // 42
```

`fjson.run(source)` nimmt JSON-Text entgegen und weist doppelte
Objektschlüssel zurück. `fjson.eval(value)` wertet bereits erzeugte
JavaScript-Werte aus. Definitionen bleiben innerhalb einer
Interpreter-Instanz erhalten.

`modules.mjs` stellt den separaten JSONL-Modul-Loader bereit. Er importiert
`math` und `logic` als qualifizierte Namensräume und nimmt eigene Module aus
einer expliziten Registry entgegen. Details und Beispiele stehen in
[MODULES.md](../MODULES.md). Der Loader ändert keine Auswertungsregel von
`fjson.mjs`.

## Browser

[browser.html](browser.html) lädt `fjson.mjs` direkt als ES-Modul und
zeigt `42`. Das Beispiel muss über einen lokalen Webserver oder eine
Website geöffnet werden; viele Browser sperren Modulimporte von
`file://`-Seiten. Ein einfacher Entwicklungsserver aus dem
Repository-Verzeichnis ist `python -m http.server 8000`; anschließend
`http://localhost:8000/js/browser.html` öffnen.

[browser-test.html](browser-test.html) zeigt die gemeinsamen
Konformitätsfälle und fünf zusätzliche Browser-Checks mit Pass/Fail-
Ergebnissen. Unter `http://localhost:8000/js/browser-test.html` laufen
die Tests automatisch; der Knopf startet sie erneut. Die kleine
[modulare fjson-IDE](../web/README.md) liegt unter
`http://localhost:8000/web/`.

Für die IDE gibt es zusätzlich eine
[vollständig eigenständige HTML-Datei](../web/fjson-studio.html). Sie
enthält `fjson.mjs`, die Registry, den fjnice-Compiler, 43 Tutorial-Schritte,
73 FJSON-Lektionen und 72 fjnice-Beispiele sowie App-Code und Styles inline. Die Datei kann
allein heruntergeladen und ohne Webserver über `file://` geöffnet werden.
Sie wird aus den modularen Quelldateien mit
`node web/build-standalone.mjs` erzeugt; `node js/test-pages.mjs` prüft
den erzeugten Inhalt und die IDE-Funktionen mit Node.

Die Referenzimplementierung installiert keinerlei Datei-, Prozess-
oder Netzwerkfunktionen. Die [Python-Host-Adapter](../SECURITY.md) sind
plattformabhängig und gehören nicht zum eingefrorenen Sprachkern.
Eine spätere Browser- oder Node-Host-Schnittstelle muss dieselbe
Default-Deny- und Aufrufprüfung eigenständig umsetzen, bevor externe
Operationen verfügbar werden.

Die reinen Bibliotheksfunktionen `@get` und `@length` helfen beim
Verarbeiten von JSON-Daten. `@get` akzeptiert ein Objekt und einen
String-Schlüssel oder ein Array und einen nichtnegativen ganzzahligen
Index. `@length` akzeptiert ein Objekt oder Array. Fehlende Schlüssel,
Indizes und falsche Typen verursachen einen `EvaluationError`.

Die reine Zahlen- und Listenbibliothek mit `@range`, `@map`, `@filter`,
`@reduce`, `@list`, Rundung und Vergleichen entspricht der Python-Implementierung.
[SHOWCASE.md](../SHOWCASE.md) enthält Semantik und Beispiele. Die
ausführbaren IDE-Lektionen werden mit `node js/test-showcase.mjs` geprüft.

Die JSON-Logikfunktionen `@matcho`, `@membero`, `@patho`, `@neqo`,
`@ge` und `@project` entsprechen der Python-Referenz.
Beispiele und Einschränkungen stehen in [LOGIC_JSON.md](../LOGIC_JSON.md).

## Sprach- und Zahlenhinweise

Ein fjson-Array ist in JavaScript und TypeScript ein gültiger Ausdruck.
Ein Deklarationsobjekt muss an einer Ausdrucksposition stehen, etwa nach
`=` oder in Klammern; ein nacktes `{...}` am Beginn einer Anweisung kann
als Block gelesen werden. Für Python-Objekte heißen die JSON-Literale
`true`, `false` und `null` dagegen `True`, `False` und `None`.

JavaScript verwendet IEEE-754-Zahlen. Der strikte JSON-Parser weist
ganzzahlige Literale und Rechenergebnisse außerhalb des sicheren
Integer-Bereichs zurück, damit keine Zahl unbemerkt gerundet wird. Für solche Werte ist die
Python-Implementierung maßgeblich. Bei direkt übergebenen JavaScript-
Zahlen kann bereits vor `eval()` eine Rundung erfolgt sein.

Die JSON-Textschnittstelle bewahrt die Reihenfolge der Objektschlüssel
für Deklarationen und Datenobjekte. Bei JavaScript-Objekten gilt die
Reihenfolge von `Object.keys`; insbesondere numerische Schlüssel können
anders geordnet werden als im Quelltext. Die gemeinsamen Fälle in
[conformance.json](conformance.json) werden von Python und JavaScript
ausgeführt. Sie prüfen die portablen Kern- und Logikregeln.

## FJ@nice und Function Registry

```js
import { Interpreter } from './js/fjson.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from './studio/fjnice.mjs';
const fj = new Interpreter();
const ast = translateNice('{"x": 1 .+. 1}');
console.log(fj.run(JSON.stringify(ast))); // { x: 2 }
console.log(coreToNice(ast));
console.log(fj.eval(['@doku', 'map']));
```

Die 62 Einträge der [kanonischen Registry](../fjson/function_registry.json)
werden durch `node js/sync-registry.mjs` in `registry.mjs` übernommen.
`lookupDoku` und die reine Runtime-Funktion `@doku` geben Kopien der
Metadaten zurück. Die Registry beschreibt keine aktuellen Host-Grants.
Neue Bibliotheksfunktionen und Frontend-Syntax sind in
[SHOWCASE.md](../SHOWCASE.md) und [studio/README.md](../studio/README.md)
dokumentiert. Die [gemeinsamen fjnice-Fixtures](../tests/fjnice_shared.json)
prüfen 44 Fälle in beiden Sprachen. Core 0.3 bleibt unverändert.

Das Studio verwendet responsive Arbeitsbereiche für sechs Tab-Typen `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku` und ein gemeinsames Ergebnisfenster darunter. Bei breiten Displays erscheint daneben die Liste globaler Sitzungsdefinitionen. `Run` richtet sich nach dem aktiven Tab. Der Browser-Test prüft auch schmale Ansichten.

Die Formatierer `formatFjson(source, width = 88)` und `formatNice(source, width = 88)` halten kurze Ausdrücke kompakt. Layout, senkrechte Trenner und Themes sind reine UI-Funktionen; siehe [Web-Doku](../web/README.md).

FJ@nice unterstützt `+ - * / ^`, Vergleiche, `.op.`, `let({bindings}, body)` und `letrec({bindings}, body)`. Die Bibliothek `@type`, `@ne`, `@dispatch` ist portabel; Dispatch erzeugt eine gewöhnliche Closure und verwendet `@apply` zur Methodenauswahl. Details: [studio/README.md](../studio/README.md).

Die Compiler übersetzen `{x := 1, y := 2}` als Deklarationsobjekt; `let({x := 1}, x)` ist die kanonische Schreibweise. Bindungslisten bleiben kompatibel.
