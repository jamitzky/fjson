# FJ@Studio — FJSON und fjnice

Die übergeordneten Sprachdesignprinzipien stehen im [FJ@-Manifest](../MANIFEST.md).

Die gemeinsame IDE befindet sich in [`web/`](../web/). Der fjnice-Compiler in [`fjnice.mjs`](fjnice.mjs) übersetzt in den eingefrorenen FJSON-Kern 0.3. Beide Editoren und die Shell verwenden die bestehende JavaScript-Referenzimplementierung; kein zweiter Interpreter.

## Benutzung

Die Menüleiste steht vollständig in einer Zeile: **Run**, **File**, **New**, **Format**, **Misc**, **Help**. Misc → Layout bietet Auto (420 CSS-Pixel pro Arbeitsbereich) und 1–12 Fenster; die tatsächliche Zahl ist durch offene Tabs und Platz begrenzt (manuell mindestens ca. 220 CSS-Pixel pro Fenster). Vertikale Trenner zwischen den oberen Fenstern sowie zwischen Ergebnis und Definitionen sind per Maus, Touch oder Pfeiltasten verschiebbar. Format bietet `fjson2fjnice`, `fjnice2fjson`, `format-fjson`, `format-fjnice`; kurze Ausdrücke bleiben kompakt, die Zielzeilenbreite ist standardmäßig 88. File bietet Load, Save, Load data und Save data. Load data lädt reines JSON in den aktiven Datentab oder öffnet einen neuen; Save data speichert den aktiven bzw. zuletzt verwendeten Datentab. Help bündelt Examples, Shell snippets, Tutorials, Doku und Handbook. Misc enthält Settings (Schriftgröße, Formatbreite, Fensterbreiten zurücksetzen), Reset session und Dark/Light theme. Das Theme wird lokal gespeichert, sofern der Browser dies erlaubt.

- **New**: sechs Tab-Typen (`json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`).
- **Format → fjson2fjnice** und **Format → fjnice2fjson**: Übersetzung in einen neuen Tab; das Original bleibt erhalten. Bei nicht direkt darstellbaren JSON-Formen verwendet die Rückübersetzung `core("...")` mit eingebettetem FJSON.
- Code, Daten, Shell und Doku erscheinen abhängig von der Breite in einem oder mehreren Arbeitsbereichen nebeneinander; ein gemeinsames Ergebnisfenster bleibt darunter. **Run** führt den aktiven Tab aus; JSON-Daten werden nur validiert und gebunden. Globale Deklarationen sind in beiden Sprachen sichtbar.
- `.fjn` und `.fjnice` für fjnice, `.json` für FJSON/Daten. Bestehende Beispiele und das Tutorial bleiben verfügbar.

```text
sq := x -> x * x
```

```text
map(x -> x * x, range(5))
```

```text
do
  sq := x -> x * x,
  map(sq, range(5))
end
```

Ergebnis: `[0,1,4,9,16]`. `do ... end` erzeugt einen lokalen Funktionsbereich; nur Deklarationen außerhalb eines Blocks bleiben in der Sitzung. Die Logikvariablen im Block haben den Namensbereich eines Funktionsaufrufs. `do end` ergibt `null`.

| Syntax | Bedeutung |
| --- | --- |
| `x := e` | Deklaration |
| `x -> e`, `(x,y) -> e` | Closure |
| `f(a,b)` | Präfixaufruf |
| `a + b`, `a - b`, `a * b`, `a / b`, `a ^ b` | Mathematische Dyaden; alte Punkt-Aliase bleiben gültig |
| `a == b`, `a != b`, `a < b`, `a <= b`, `a > b`, `a >= b` | Vergleichsdyaden |
| `a .op. b` | Benannte Dyade |
| `let({x := a}, b)` | Lokale sequenzielle Bindungen (`@let`) |
| `letrec({x := a}, b)` | Lokale vorab reservierte Bindungen (`@letrec`) |
| `b .with. {x := a}`, `b ~ {x := a}` | Lokale sequenzielle Bindungen, übersetzt zu `let({x := a}, b)` |
| `(x,y) => {a := expr}` | Konstruktor-Closure mit öffentlichem Feld `a` |
| `p["a"]` | Feldwert oder Funktion lesen |
| `@p["a"]`, `@p["f"] 2` | Indizierte Funktion ohne oder mit Argumenten aufrufen |
| `x\|f` | `f(x)` |
| `xs\|map(f,_)` | `map(f,xs)` |
| `a[i]` | `get(a,i)` gemäß Referenzruntime (Index ab 0, keine negativen Indizes) |
| `!X` | Logikvariable |
| `plus@math(a,b)` | qualifizierter Name, sofern gebunden |
| `core("[\\"@plus\\",1,2]")` | expliziter eingebetteter FJSON-Ausdruck |

Operatorpräzedenz (stark nach schwach): Aufruf/Index/Pipe, Potenz `^` (rechtsassoziativ), unäres Minus, Multiplikation/Division, Addition/Subtraktion, sonstige benannte Dyaden, Vergleiche, `and`, `or`. Alle anderen Infixoperatoren assoziieren links. `-2^2` ergibt -4, `(-2)^2` ergibt 4. Ein unmittelbar vor einer Zahl stehendes Minus ohne stärkeren Folgeoperator ergibt ein negatives JSON-Literal; `negate(x)` bzw. `- x` ruft die unäre Funktion auf. Strings mit `@`-Präfix oder logischem Variablennamen werden als Literale quotiert; unquotierte Namen sind Referenzen. `core` ist syntaktischer Zucker und keine neue Kernfunktion. Die Rückübersetzung versucht lesbare Syntax und prüft den strukturellen Roundtrip; komplexe Kernformen bleiben eingebettetes JSON. JSONL-Moduldirektiven werden nicht als neue fjnice-Syntax eingeführt.

`.with.` und `~` sind gleichwertig und binden schwach und linksassoziativ. Bei
`x .with. {x := y} .with. {y := 42}` liegt die Bindung von `y`
im äußeren `let`. Innerhalb eines Bindungsobjekts gilt die Reihenfolge
der Einträge wie bei `let`.

`=>` erzeugt eine Funktion mit den angegebenen Parametern. Bei jedem Aufruf
werden die Feldnamen mit `@letrec` vorab reserviert und die Initialisierer
in Reihenfolge ausgewertet. Das Ergebnis enthält die Felder als Objekt.
Methoden sind Closures und können auch später deklarierte Felder verwenden.
`x := x` exportiert einen gleichnamigen Konstruktorparameter direkt.
Andere Initialisierer dürfen noch nicht initialisierte Felder nicht lesen. `@p["f"] 2` übersetzt zu `apply(get(p,"f"), [2])`.
Bei `p["f"]` erhält man den gespeicherten Wert selbst.

```fjnice
do
  Point := (x,y) => {
    x := x,
    y := y,
    norm := () -> sqrt(x^2+y^2)
  },
  p := Point(3,4),
  @p["norm"]
end
```

## Unicode und relationale Operatoren

Die folgenden drei Ausdrücke erzeugen denselben FJSON-AST und liefern
jeweils `[1,2]`. Jede Zeile ist ein eigenes Programm.

```text
run(10, !X, choice(unify(!X, 1), conj(unify(!X, 2), neqo(!X, 1))))
Query(10, !X, !X === 1 .Or. !X === 2 .And. !X !== 1)
Query(10, !X, !X ≡ 1 ∨ !X ≡ 2 ∧ !X ≠ 1)
```

Der direkte Aufruf `Query(n, term, goal)` steht für `run(n, term, goal)`.
Für eine Funktionsreferenz oder Pipe verwende `run`. Lokale Bindungen für `Query` und
die Namen der Punktoperatoren haben Vorrang. Bei gleichnamigen Funktionen
aus anderen Übersetzungseinheiten verwende qualifizierte Namen. `==` und `!=` vergleichen Werte.
Unifikation und Ungleichheitsconstraints erzeugen Goals für die Suche.

| Infix | Übersetzung | Bindungsstärke |
| --- | --- | ---: |
| `×`, `÷` | `times`, `divide` | 20 |
| `x ∈ xs`, `x .In. xs` | `membero(xs,x)` | 6 |
| `.Match.`, `.Ge.` | `matcho`, `ge` | 6 |
| `≡`, `===` | `unify` | 4 |
| `≠`, `!==` | `neqo` | 4 |
| `∧`, `.And.` | `conj` | 2 |
| `∨`, `.Or.` | `choice` | 1 |

Höhere Zahlen binden stärker. Die Reihenfolge bei der Mitgliedschaft
berücksichtigt die Signatur der Bibliothek. Ein Beispiel mit Ergebnis `[2,3]` ist

```text
Query(5, !X, !X ∈ [1,2,3] ∧ !X .Ge. 2)
```

Wortnamen beginnen mit einem Buchstaben oder Unterstrich. Danach sind auch
Dezimalziffern und kombinierende Zeichen erlaubt. Namen bleiben exakt wie
eingegeben. Logikvariablen behalten die ASCII-Regel für `!X`.
Ein einzelnes Nicht-ASCII-Symbol der Unicode-Kategorie Sm oder So kann
selbst ein Name sein. Zusammengesetzte Emoji-Sequenzen sind ausgenommen.
Freie Symbole funktionieren als Präfix und als Infix mit Bindungsstärke 6.

```text
let({🔥 := φ -> φ^2}, 🔥(4))
let({⊕ := (x,y) -> x+y+1}, 3 ⊕ 4)
```

Im Studio ersetzt Tab im FJ@nice-Editor z. B. `\alpha`, `\equiv`, `\neq`,
`\in`, `\wedge`, `\vee`, `\oplus` oder `\otimes` direkt vor dem Cursor.
Die Eingabe eines Symbols definiert noch keine Funktion.

### Lokale Algebren

In `let({∧ := times}, 3 ∧ 4)` wird der Aufruf zu `["@∧",3,4]`.
Die lokale Bindung bestimmt die Funktion. Die Bindungsstärke bleibt 2.
Klammern machen die Gruppierung unabhängig von der gewählten Algebra.
Auch `∈ := minus` erhält seine Argumente in Quellreihenfolge. Nur der
Standardalias für Mitgliedschaft dreht die Argumente für `membero` um.

In `let` sind frühere Deklarationen sichtbar, in `letrec` alle lokalen
Namen. Lambdaparameter und Deklarationen in `do` gelten im jeweiligen
Bereich. Nach dessen Ende gilt wieder die äußere Belegung. Diese
Auflösung erfolgt pro Quelltext. Für eigene Belegungen von Standardaliasen
über mehrere Editorläufe hinweg muss die Bindung im selben Ausdruck
stehen oder eine passende Operatortabelle übergeben werden.

### Eigene Tabellen in der Compiler-API

Ein optionales JSON-Objekt ordnet einem einzelnen Unicode-Infixsymbol einen
Funktionsnamen und eine ganzzahlige Bindungsstärke von 1 bis 100 zu.
Die Konfiguration gilt nur für die jeweilige Übersetzung. Sie kann auch
vordefinierte Unicode-Infixaliase überschreiben. ASCII-Syntax bleibt geschützt.

```python
from fjson.fjnice import translate
translate("1 + 2 ⊗ 3", {"⊗": ["times", 20]})
```

```js
import {translateNice, formatNice} from "./fjnice.mjs";
const operators = {"⊗": ["times", 20]};
translateNice("1 + 2 ⊗ 3", operators);
formatNice("1+2⊗3", 88, operators);
```

Beide Übersetzer erzeugen `["@plus",1,["@times",2,3]]`. Die Rückübersetzung
aus FJSON kann die ursprüngliche Symbolwahl nicht rekonstruieren.

## Lokale Algebren und Multiple Dispatch

```text
let({
  add := plus,
  plus := min,
  times := add
},
  (2 + 3) * 4
)
```

Ergebnis: 6. `+` bedeutet `plus(a,b)`, und `a .plus. b` ebenso.
Die fünf arithmetischen Operatoren sowie Vergleiche sind Namensaliase,
keine reservierten Kernoperationen. Eine lokale Bindung kann sie
überschreiben. Die Syntax ist `let({x := e, y := f}, body)` bzw. `letrec({x := e}, body)`. Das Bindungsobjekt ist syntaktisch und wird direkt als FJSON-Deklarationsobjekt übernommen. Leere Objekte sind zulässig; doppelte Namen und gewöhnliche Datenfelder innerhalb eines Bindungsobjekts sind Fehler. `let` bindet sequenziell; `letrec` reserviert alle
Namen vorab, und der Zugriff auf nicht initialisierte Namen ist ein
Fehler. Beide sind syntaktischer Zucker für die gleichnamigen Kernformen
und teilen den Logikvariablen-Namensbereich mit der Umgebung; `do` bleibt
ein Block in einer parameterlosen Closure.

```text
let({
  scalarPlus := plus,
  plus := dispatch([
    ["number", "number", scalarPlus],
    ["array", "array", (a,b) ->
      map(i -> scalarPlus(a[i], b[i]), range(length(a)))]
  ])
},
  [1,2,3] + [4,5,6]
)
```

Ergebnis: `[5,7,9]` (die Beispieldyade setzt gleich lange Arrays voraus).
`dispatch` liefert eine normale binäre Closure. Einträge sind Tripel
`[TypA, TypB, Funktion]`. Exakte Paare haben Vorrang; danach folgen
einzelne Wildcards `"*"` und zuletzt `["*","*",f]`. Zwei gleich
spezifische Treffer, doppelte Signaturen und fehlende Methoden sind Fehler.
Alle Methoden müssen zwei Argumente akzeptieren. `type(v)` liefert
`number`, `string`, `boolean`, `null`, `array`, `object`,
`function`, `logic`, `goal`, `graph`, `node`, `pattern` oder
`other`. Ein nichtleerer, nicht reservierter String im Objektfeld
`type` (z. B. `"complex"`) kennzeichnet einen eigenen Typ. Dies ist ein
explizites Tag, keine Strukturvalidierung und keine Vererbung. Arrays
werden nicht automatisch als Vektoren oder Matrizen erkannt. Die Methoden
werden über den regulären Kernaufruf ausgeführt; die Registry kennzeichnet
Dispatch konservativ hinsichtlich indirekter Effekte. `ne` ist strukturelle
Ungleichheit, entsprechend `!=`.

Die Rückübersetzung rendert Standardoperatoren und let/letrec lesbar;
bei nicht exakt rückübersetzbaren Formen bleibt `core(...)` erhalten.

## Deklarationsobjekte

`{x := 1, y := x + 1}` wird direkt zu
`{"@x":1,"@y":["@plus","@x",1]}`. Außerhalb von let werden die
Deklarationen im aktuellen Geltungsbereich nacheinander ausgewertet;
der Wert des Objektausdrucks ist der letzte deklarierte Wert.
Mit `quote({x := 1, y := 2})` erhält man dagegen das Objekt als Daten.
Gewöhnliches JSON mit zitierten Schlüsseln bleibt Daten; insbesondere
`{"@x":1,"@y":2}` wird in FJ@nice weiterhin automatisch quotiert.
Deklarationsfelder und gewöhnliche JSON-Felder dürfen nicht im selben
Objekt gemischt werden. Für let/letrec ist die geschweifte Form die
einzige Schreibweise.

## JSON ist Teil von fjnice

```text
{
  "x": 1 + 1,
  "nested": {"y": sqrt(144)},
  "values": map(x -> x * x, range(5))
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
python -m fjson.fjnice '{"x": 1 + 1}'
python -m fjson.fjnice --run '{"x": 1 + 1}'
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

Das Studio bietet 72 zusätzliche fjnice-Beispiele neben den 73 ursprünglichen FJSON-Lektionen. `Formatieren`, `Doku` und `Handbuch` sind offline verfügbar. Die [kanonische Registry](../fjson/function_registry.json) enthält 62 Einträge; die [153 gemeinsamen Testfälle](../tests/fjnice_shared.json) prüfen Parser und Runtimes. Pro 420 CSS-Pixel wird ein Arbeitsbereich sichtbar (mindestens einer); ab 1100 CSS-Pixeln erscheint neben dem Ergebnis die Liste der globalen Definitionen.

Der untere Bereich hat drei feste Tabs **Results | Info | HTML**. Info zeigt globale Definitionen auf jeder Bildschirmgröße. HTML ist eine gemeinsame Vorschau, kein oberer Editor-Tab. `render@dom` schaltet automatisch zur Vorschau; der aktive Editor bleibt unverändert. Der horizontale Trenner ist weiterhin verschiebbar.

### Berechnete Ziele in Pipes

Eine geklammerte Expression nach `|` liefert eine einstellige Funktion.
Der Eingangswert wird als einziges Argument übergeben. So lassen sich
J-Kombinatoren direkt verwenden, sobald das Modul `j` geladen ist.

```fjnice
range(10) | (insert@j(plus))
```

Das Ergebnis ist 45. In Studio kann das Ziel auch als Präfixaufruf
geschrieben werden, etwa `range(10) | (@insert@j plus)`.
Die bisherige Form `x | f(a, _)` behält ihre Bedeutung. Ein `_` in
einem geklammerten Ziel wird nicht durch die Pipe ersetzt. Verwende
dafür die bisherige Platzhalterform. Beide Parser übersetzen das
geklammerte Ziel in `@apply` mit einer einstelligen Argumentliste.

Indexed Funktionen lassen sich direkt oder per Pipe aufrufen.

```fjnice
p["scale"](2)
2 | p["scale"]
2 | (p["scale"])
```

Die drei Formen entsprechen `@p["scale"] 2`.
