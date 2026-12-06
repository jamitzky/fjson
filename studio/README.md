# FJ@Studio — FJSON und fjnice

Die gemeinsame IDE befindet sich in [`web/`](../web/). Der fjnice-Compiler in [`fjnice.mjs`](fjnice.mjs) übersetzt in den eingefrorenen FJSON-Kern 0.3. Beide Editoren und die Shell verwenden die bestehende JavaScript-Referenzimplementierung; kein zweiter Interpreter.

## Benutzung

Die Menüleiste steht vollständig in einer Zeile: **Run**, **New window**, **Layout**, **Format**, **File**, **Help**, **Misc**. Layout bietet Auto (420 CSS-Pixel pro Arbeitsbereich) und 1–12 Fenster; die tatsächliche Zahl ist durch offene Tabs und Platz begrenzt (manuell mindestens ca. 220 CSS-Pixel pro Fenster). Vertikale Trenner zwischen den oberen Fenstern sowie zwischen Ergebnis und Definitionen sind per Maus, Touch oder Pfeiltasten verschiebbar. Format bietet `fjson2fjnice`, `fjnice2fjson`, `format-fjson`, `format-fjnice`; kurze Ausdrücke bleiben kompakt, die Zielzeilenbreite ist standardmäßig 88. File bietet Load, Save, Load data und Save data. Load data lädt reines JSON in den aktiven Datentab oder öffnet einen neuen; Save data speichert den aktiven bzw. zuletzt verwendeten Datentab. Help bündelt Examples, Shell snippets, Tutorials, Doku und Handbook. Misc enthält Settings (Schriftgröße, Formatbreite, Fensterbreiten zurücksetzen), Reset session und Dark/Light theme. Das Theme wird lokal gespeichert, sofern der Browser dies erlaubt.

- **New window**: sechs Tab-Typen (`json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`).
- **Format → fjson2fjnice** und **Format → fjnice2fjson**: Übersetzung in einen neuen Tab; das Original bleibt erhalten. Bei nicht direkt darstellbaren JSON-Formen verwendet die Rückübersetzung `core("...")` mit eingebettetem FJSON.
- Code, Daten, Shell und Doku erscheinen abhängig von der Breite in einem oder mehreren Arbeitsbereichen nebeneinander; ein gemeinsames Ergebnisfenster bleibt darunter. **Run** führt den aktiven Tab aus; JSON-Daten werden nur validiert und gebunden. Globale Deklarationen sind in beiden Sprachen sichtbar.
- `.fjn` und `.fjnice` für fjnice, `.json` für FJSON/Daten. Bestehende Beispiele und das Tutorial bleiben verfügbar.

```text
sq := x -> x .*. x
```

```text
map(x -> x .*. x, range(5))
```

```text
do
  sq := x -> x .*. x,
  map(sq, range(5))
end
```

Ergebnis: `[0,1,4,9,16]`. `do ... end` erzeugt einen lokalen Funktionsbereich; nur Deklarationen außerhalb eines Blocks bleiben in der Sitzung. Die Logikvariablen im Block haben den Namensbereich eines Funktionsaufrufs. `do end` ergibt `null`.

| Syntax | Bedeutung |
| --- | --- |
| `x := e` | Deklaration |
| `x -> e`, `(x,y) -> e` | Closure |
| `f(a,b)` | Präfixaufruf |
| `a .+. b`, `a .*. b` | Arithmetik (auch `.-.` und `./.`) |
| `a .eq. b`, `a .and. b` | Vergleich / logischer Operator |
| `x\|f` | `f(x)` |
| `xs\|map(f,_)` | `map(f,xs)` |
| `a[i]` | `get(a,i)` gemäß Referenzruntime (Index ab 0, keine negativen Indizes) |
| `!X` | Logikvariable |
| `plus@math(a,b)` | qualifizierter Name, sofern gebunden |
| `core("[\\"@plus\\",1,2]")` | expliziter eingebetteter FJSON-Ausdruck |

Operatorpräzedenz (stark nach schwach): Postfix/Index, Multiplikation/Division, Addition/Subtraktion, sonstige benannte Operatoren, Vergleiche, `and`, `or`. Gleichrangige Infixoperatoren assoziieren links. Strings mit `@`-Präfix oder logischem Variablennamen werden als Literale quotiert; unquotierte Namen sind Referenzen. `core` ist syntaktischer Zucker und keine neue Kernfunktion. Die Rückübersetzung versucht lesbare Syntax und prüft den strukturellen Roundtrip; komplexe Kernformen bleiben eingebettetes JSON. JSONL-Moduldirektiven werden nicht als neue fjnice-Syntax eingeführt.

## JSON ist Teil von fjnice

```text
{
  "x": 1 .+. 1,
  "nested": {"y": sqrt(144)},
  "values": map(x -> x .*. x, range(5))
}
```

Ergebnis: `{"x":2,"nested":{"y":12},"values":[0,1,4,9,16]}`.

Objektschlüssel müssen JSON-Strings sein, Werte sind beliebige Ausdrücke. Arrays, Objekte und die übrige fjnice-Syntax dürfen verschachtelt werden. Anführungszeichen unterscheiden Literale von Referenzen und Logikvariablen. Reine JSON-Objekte mit mindestens einem @-Schlüssel werden automatisch als Daten quotiert. Berechnete Werte in Objekten mit @-Schlüsseln sind im aktuellen Kern nicht darstellbar und werden deshalb mit einem Parserfehler abgelehnt; `x := e` bleibt die Deklarationssyntax. Wie der Referenzinterpreter lehnt fjnice doppelte Schlüssel und Zahlen außerhalb des unterstützten Bereichs ab. Die JS-Rückübersetzung und die JS-Pretty-Printer unterstützen Objekte; Python bietet derzeit die Vorwärtsübersetzung.

## Build und Tests

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Der vorhandene Pages-Workflow baut und testet die Einzeldatei einschließlich der neuen Syntax. Die Browser-Runtime bleibt ohne Datei-, Netzwerk- oder Prozess-Capabilities; Python-Host-Adapter sind separat und opt-in. Die Syntaxerweiterung ist kein formaler Sicherheitsbeweis; Lean-Verifikation und Worker-Isolation sind nicht Bestandteil dieser Änderung.

## Python-Compiler und gemeinsame Bibliothek

```sh
python -m fjson.fjnice '{"x": 1 .+. 1}'
python -m fjson.fjnice --run '{"x": 1 .+. 1}'
python -m fjson.fjnice --run --file program.fjn
```

Der Python-Compiler [`fjson.fjnice.translate`](../fjson/fjnice.py) erzeugt denselben JSON-AST wie der
Studio-Compiler für die gemeinsamen Konformitätsfälle. Wiederholte direkte
Pipe-Platzhalter (`x|f(_, _)`) werden über eine hygienische lokale
`@let`-Bindung ausgewertet, genau einmal und vor dem Zielaufruf. Ein
einzelner Platzhalter und Pipes ohne Platzhalter behalten ihre bisherige
Übersetzung. `if(c, x)` ist Frontend-Zucker für `if(c, x, null)`.

`doku()`, `doku("map")` und `doku("suche", "liste")` greifen auf das
gemeinsame statische Funktionsregister zu. Im FJSON-Kern muss ein Name mit
@ quotiert werden, z. B. `["@doku", ["@quote", "@map"]]`.
Das Register beschreibt die Standardbibliothek, nicht die Berechtigungen
einer konkreten Host-Sitzung; unbekannte oder indirekte Effekte sind null,
nicht eine Sicherheitsfreigabe. Formale Beweise sind nicht Bestandteil
der Metadaten.

Neue Bibliotheksnamen vermeiden Änderungen an alten Signaturen:
`sum(...)`, `product(...)`, `at(xs,-1)`, `fold1(f,xs)`,
`textlength("😀")`, `divexact(a,b)`. Letzteres akzeptiert nur exakt
teilbare sichere Ganzzahlen. `textlength` zählt Unicode-Codepoints.
Die alten binären Operatoren, der Indexzugriff und die Kernformen bleiben
unverändert.

```sh
node js/sync-registry.mjs --check
node js/test-fjnice-shared.mjs
python -m unittest discover -s tests -p test_fjnice_shared.py
```

Das Studio bietet 59 zusätzliche fjnice-Beispiele neben den 73 ursprünglichen FJSON-Lektionen. `Formatieren`, `Doku` und `Handbuch` sind offline verfügbar. Die [kanonische Registry](../fjson/function_registry.json) enthält 59 Einträge; die [44 gemeinsamen Testfälle](../tests/fjnice_shared.json) prüfen Parser und Runtimes. Pro 420 CSS-Pixel wird ein Arbeitsbereich sichtbar (mindestens einer); ab 1100 CSS-Pixeln erscheint neben dem Ergebnis die Liste der globalen Definitionen.
