# fjson

![Overview](https://github.com/jamitzky/fjson/blob/main/images/image_adc1486f.jpg)

**Sprachdesign:** [FJ@-Manifest für FJSON und FJ@nice](MANIFEST.md).

**fjson Studio:** [IDE online](https://jamitzky.github.io/fjson/web/) (nach erfolgreichem Pages-Deployment) · [Download-Startseite](https://jamitzky.github.io/fjson/) · [Web-IDE-Dokumentation](web/README.md) · [Ein-Datei-Design-Manifest](web/DESIGN-MANIFEST.md).

**fjson** ist die Grundlage für eine in JSON geschriebene Implementierung von FJ@. Das Python-Modul und das JavaScript-ES-Modul werten denselben definierten Sprachkern aus: Referenzen, Funktionen, Funktionsaufrufe, lexikalische Bindungen und die unten beschriebenen besonderen Formen.

> **Stand:** Das Repository mit Python-Paketversion 0.8 enthält den [eingefrorenen Sprachkern 0.3](CORE.md), die erste [Logikbibliothek](LOGIC.md), die [JSON-Graphsicht](GRAPH.md), [reine Arithmetik und Listenoperationen](SHOWCASE.md), einen separaten [Modul-Loader](MODULES.md), [Python-Host-Adapter mit Ressourcenscopes](SECURITY.md) und eine [JavaScript-/TypeScript-Referenz für Browser und Node](js/README.md). Quellformen und Auswertungsregeln stehen in [GRAMMAR.ebnf](GRAMMAR.ebnf) und [SEMANTICS.md](SEMANTICS.md).

## FJ@nice: lesbare Oberflächensyntax und CLI

FJ@nice ist in Python und JavaScript implementiert und übersetzt in den
unveränderten [Core 0.3](CORE.md). JSON-Daten sind auch fjnice-Ausdrücke;
Objektwerte und Arrayelemente können berechnet werden.

```text
{
  "x": 1 .+. 1,
  "values": map(x -> x .*. x, range(5))
}
```

Ergebnis: `{"x":2,"values":[0,1,4,9,16]}`.

```sh
python -m fjson.fjnice '1 .+. 2'
python -m fjson.fjnice --run '{"x": 1 .+. 1}'
python -m fjson.fjnice --run --file program.fjn
```

Beide Frontends unterstützen Deklarationen, Lambdas, Infixoperatoren,
Pipelines und lokale `do ... end`-Blöcke. Der JS-Compiler bietet auch
Rückübersetzung und Formatierer für beide Syntaxen. Die Details und
Grenzen stehen in [studio/README.md](studio/README.md).

### Mathematische Operatoren und lokale Bindungen

```text
let({
  sq := x -> x^2,
  x := 3
},
  sq(x) + 1
)
```

Ergebnis: 10. Standardoperatoren `+ - * / ^` und Vergleiche sind
Aliase für benannte Funktionen; `a .op. b` bleibt die allgemeine
Infixsyntax. `let` und `letrec` übersetzen direkt in die vorhandenen
Kernformen; `do ... end` bleibt ein lokaler Closure-Block.
Mit `.with.` oder `~` stehen lokale Bindungen hinter dem Ausdruck.

```fjnice
sqrt(a^2+b^2) .with. {a := 3, b := 4}
```

Das entspricht `let({a := 3, b := 4}, sqrt(a^2+b^2))` und ergibt 5.
Die Bindungen werden von links nach rechts ausgewertet. `sqrt(a^2+b^2) ~ {a := 3, b := 4}` ist gleichwertig.
Konstruktoren mit `=>` verwenden intern `letrec`, sodass Methoden
auch auf später deklarierte Methoden verweisen können.
Mit `type` und `dispatch` kann eine dyadische Funktion nach beiden
Argumenttypen auswählen. Details und Beispiele: [FJ@nice](studio/README.md).

## Selbstbeschreibende Standardbibliothek

Die gemeinsame [Function Registry](fjson/function_registry.json) enthält
62 Einträge für Kernformen und Standardfunktionen. `doku()`,
`doku("map")` und `doku("suche", "liste")` sind reine
Bibliotheksaufrufe in beiden Runtimes. In FJSON entspricht beispielsweise
`["@doku","map"]` der zweiten Abfrage. Die Registry beschreibt Signaturen,
Typen, ausgewählte algebraische Eigenschaften und Effekte. Sie ist
keine Typprüfung, kein formaler Beweis und keine Capability-Freigabe.

Neue Funktionen ergänzen die bestehenden Signaturen: `@sum` und
`@product` (variadisch), `@at` (auch negative Indizes),
`@fold1` (Faltung ohne Startwert), `@textlength` (Unicode-Codepoints)
und `@divexact` (exakt teilbare sichere Ganzzahlen). Details:
[SHOWCASE.md](SHOWCASE.md). Die Kernformen bleiben unverändert.

## Grundidee

Ein FJ@-Programm ist ein JSON-Wert. JSON-Zahlen, boolesche Werte, `null` und gewöhnliche Strings können Daten sein. Ein String, der mit `@` beginnt, ist dagegen ein **Bezeichner**: Er verweist auf eine Variable, ein Symbol oder eine Funktion. Beispielsweise bezeichnet `"@x"` einen gebundenen Wert und `"@plus"` eine Funktion. Ein unbekannter Bezeichner löst einen Fehler aus. Ein String wie `"!X"` bezeichnet einen logischen Variablenwert; dessen Namensbereich wird unten erklärt.

JSON-Arrays dienen sowohl als Daten als auch als Ausdrücke. Ein nicht zitiertes Array mit einem `@`-Namen an erster Stelle ist eine besondere Form oder ein **Präfixaufruf**. Ein unbekannter Name, ein nicht aufrufbarer Wert oder eine falsche Argumentzahl ist ein Fehler. Alle anderen Arrays werden elementweise als Datenarrays ausgewertet; sie sind keine impliziten Folgen, die nur ihren letzten Wert liefern.

Ein nichtleeres JSON-Objekt, dessen Schlüssel alle `@`-Bezeichner sind, ist eine **Deklaration**. Seine Werte werden in Schlüsselreihenfolge ausgewertet und in der aktuellen Umgebung gebunden. Das Objekt liefert den Wert seiner letzten Deklaration. Auf oberster Ebene bleiben die Namen für spätere Aufrufe derselben Interpreter-Instanz erhalten. Ein Objekt ohne `@`-Schlüssel ist ein Datenobjekt; auch `{}` ist ein Datenobjekt. Gemischte Schlüssel sind ein Fehler. `@quote` macht ein Deklarationsobjekt stattdessen zu unveränderten Daten.

## Der erste Baustein: `@function`

`@function` erzeugt eine Funktion aus einer Parameterliste und einem Rumpf:

```json
["@function", ["@x"], ["@plus", "@x", 1]]
```

Dies ist eine Funktion mit einem Parameter. Bei einem Aufruf wird der übergebene Wert an `@x` gebunden, und der Rumpf wird in dieser Umgebung ausgewertet. Mit `41` als Argument liefert sie `42`. `@plus` ist dabei eine eingebaute Funktion für Addition.

Die allgemeine Form des ersten Kerns ist:

```json
["@function", ["@x", "@y"], ["@plus", "@x", "@y"]]
```

Die Parameterliste enthält unterschiedliche Bezeichner, die mit `@` beginnen. `@function` wertet den Rumpf beim Erzeugen der Funktion noch nicht aus. Die Funktion ist ein Wert: Sie kann gebunden, übergeben und zurückgegeben werden.

### Parameter mit Standardwerten

Statt einer Liste kann `@function` ein JSON-Objekt als Parameterspezifikation erhalten. Jeder Schlüssel ist ein Parametername, der zugehörige Wert sein Standardausdruck:

```json
["@function", {"@x": 1}, ["@plus", "@x", 1]]
```

Ohne Argument wird `@x` auf `1` gesetzt und die Funktion liefert `2`. Mit einem Argument überschreibt dieses den Standardwert; mit `41` liefert die Funktion `42`. Ein Beispiel für beide Aufrufe:

```json
["@let",
  {"@inc": ["@function", {"@x": 1}, ["@plus", "@x", 1]]},
  ["@plus", ["@inc"], ["@inc", 41]]]
```

Erwartetes Ergebnis: `44`.

Die Listenform bezeichnet weiterhin Pflichtparameter; in der Objektform haben alle Parameter einen Standardwert. Bei mehreren Objekteinträgen ist ihre Reihenfolge im JSON-Quelltext die Positionsreihenfolge der Argumente. Der Python-Lader muss diese Reihenfolge erhalten. Standardausdrücke werden einmal bei der Erzeugung der Funktion in der dortigen lexikalischen Umgebung ausgewertet, bevor ein Aufruf sie gegebenenfalls überschreibt. Eine Mischung aus Pflichtparametern und Parametern mit Standardwerten ist in diesem ersten Format noch nicht festgelegt.

### Lexikalische Closures

Eine Funktion merkt sich die Umgebung, in der sie erzeugt wurde. Dadurch können freie Bezeichner im Rumpf auch später noch auf ihre ursprünglichen Bindungen zugreifen. Dieser lexikalische Geltungsbereich macht `@function` zur Grundlage für Funktionen höherer Ordnung.

Ein Beispiel:

```json
["@let",
  {"@n": 1},
  ["@function", ["@x"], ["@plus", "@x", "@n"]]]
```

Das Ergebnis ist eine Funktion, die `@n` mit dem Wert `1` festhält. Wird sie später mit `41` aufgerufen, ist das Ergebnis `42`.

## Sprachkern: besondere Formen

Einige Formen müssen vom Auswerter selbst erkannt werden. Eine gewöhnliche Funktion bekommt bereits ausgewertete Argumente und kann daher weder eine Bindung anlegen noch die Auswertung eines Zweigs verhindern. Neben Deklarationsobjekten sind die folgenden `@`-Namen für den Sprachkern reserviert:

| Form | Auswertungsregel |
| --- | --- |
| `@quote` | Gibt den folgenden JSON-Wert unverändert zurück; Referenzen und Aufrufe darin werden nicht ausgewertet. |
| `@function` | Erzeugt eine lexikalische Closure aus Parametern und einem noch nicht ausgewerteten Rumpf. |
| `@let` | Erzeugt eine lokale Umgebung, wertet ihre Bindungen aus und wertet darin den Rumpf aus. |
| `@letrec` | Legt alle lokalen Namen vor der Auswertung der Bindungen an, damit sich Funktionen rekursiv und gegenseitig aufrufen können. |
| `@if` | Wertet die Bedingung und anschließend nur den gewählten Zweig aus. |
| `@and`, `@or` | Werten Operanden von links nach rechts mit Kurzschluss aus und liefern den jeweils entscheidenden Wert. |
| `@try` | Fängt Auswertungsfehler ab; ein optionaler Ersatz-Ausdruck wird nur im Fehlerfall ausgewertet. Ohne Ersatz entsteht ein Fehlerobjekt. Ressourcen- und Sicherheitsfehler bleiben Fehler. |
| `@apply` | Ruft eine ausgewertete Funktion mit den Werten einer ausgewerteten Argumentliste auf. |

Ein Deklarationsobjekt kann mehrere Namen in einem Schritt binden. Spätere Werte können frühere Namen verwenden:

```json
{"@x": 41, "@answer": ["@plus", "@x", 1]}
```

Erwartetes Ergebnis: `42`. Bei einer fortbestehenden Interpreter-Sitzung bleiben `@x` und `@answer` für spätere Auswertungen gebunden. `@let` verwendet dasselbe Prinzip der geordneten Bindungen, begrenzt die Namen aber auf seinen lokalen Rumpf. Die Werte eines Deklarationsobjekts werden nacheinander ausgewertet; wenn ein späterer Wert fehlschlägt, bleiben frühere Bindungen bestehen.

Für Bedingungen gilt: `false`, `null`, `0`, `""`, `[]` und `{}` sind falsch; andere Werte sind wahr. `@if` wertet den nicht gewählten Zweig nicht aus. `@and` und `@or` liefern einen Operandenwert statt ihn in einen booleschen Wert umzuwandeln. Ohne Operanden liefern sie `true` beziehungsweise `false`.

`@list` ist eine variadische Bibliotheksfunktion: `[...,]` kann einen ausgewerteten `@`-Wert an erster Stelle nicht eindeutig als Datenarray darstellen. `["@list", "@y"]` erzeugt dagegen ein Array mit dem Wert von `@y`; `["@list"]` ergibt `[]`. Mit `["@list", ["@quote", "@plus"], "@x", 1]` lässt sich ein Ausdruck als Datenwert zusammensetzen, ohne ihn auszuführen.

`@apply` ist zusätzlich ein **Laufzeit-Primitiv** für `["@apply", funktion, argumentliste]`. Es übergibt die Werte der ausgewerteten Argumentliste direkt an die Funktion, ohne diese Werte nochmals als FJ@-Quelltext zu interpretieren. Das benötigt Unterstützung im Aufrufmechanismus, ist aber keine neue Bindungs- oder Kontrollform. `@try` fängt `EvaluationError` und dessen Unterklassen ab, aber weder `ResourceLimitError` noch `SecurityError`; ohne Ersatz liefert es `{"error": "Klassenname", "message": "Text"}`. Bereits erfolgte Deklarationen werden durch `@try` nicht zurückgerollt.

Operationen wie `@plus`, `@range`, `@map`, `@filter` und `@reduce` sind aufrufbare Bibliotheksfunktionen, keine reservierten Sprachformen. Das Paket bietet Grundarithmetik, Rundung, Zahlenvergleiche, JSON-Zugriff sowie die Logikfunktionen `@unify`, `@matcho`, `@membero`, `@patho`, `@neqo`, `@ge`, `@project`, `@choice`, `@conj` und `@run`. [SHOWCASE.md](SHOWCASE.md) erklärt die Zahlen- und Listenoperationen; die [IDE](web/README.md) bietet 73 ursprüngliche FJSON-Lektionen und 72 zusätzliche fjnice-Beispiele, elf Shell-Snippets und ein geführtes Tutorial mit 43 Schritten. `@get` liest einen Objektschlüssel oder einen Arrayindex; `@length` zählt Einträge. Bei fehlendem Schlüssel oder Index entsteht ein Fehler. `@compose` und `@curry` sind noch nicht als Bibliotheksfunktionen enthalten. Ein später aus Leistungsgründen nativer Rechenkern bleibt eine aufrufbare Funktion statt eines Keywords.

Der separate [Modul-Loader](MODULES.md) verarbeitet JSONL-Direktiven wie
`["@import", "math"]` und `@namespace`. Er bindet Funktionen bei Bedarf
unter Namen wie `@plus@math` und `@unify@logic`. Diese Direktiven sind
keine Formen des Sprachkerns; bestehende unqualifizierte Programme laufen
weiter.

Die optionale [J-Funktionsbibliothek](J_MODULE.md) ist ein registrierbares
JSONL-Modul. Sie definiert explizite Hooks, Forks, Atop, Each, Insert und
Curry als fjson-Closures, ohne CORE 0.3 oder den Evaluator zu ändern.

## Auswertung und Aufrufe

Der Python-Auswerter setzt diese Grundregeln um:

| Form | Bedeutung |
| --- | --- |
| `42`, `true`, `null`, `"text"` | Literale Werte |
| `"@x"` | Referenz auf eine Bindung oder eingebaute Funktion |
| `["@function", ["@x"], rumpf]` | Funktion mit Pflichtparameter erzeugen |
| `["@function", {"@x": 1}, rumpf]` | Funktion mit Standardwert für `@x` erzeugen |
| `["@plus", 41, 1]` | Funktion mit zwei Argumenten aufrufen |
| `["@let", {"@n": 1}, rumpf]` | Lokale Bindung für einen Rumpf |
| `{"@n": 1}` | Wert in der aktuellen Umgebung deklarieren |
| `["@quote", "@x"]` | `"@x"` als Datenwert zurückgeben, ohne die Referenz aufzulösen |

`@quote` wird benötigt, wenn ein mit `@` beginnender String, ein Array mit führendem `@`-String oder ein Deklarationsobjekt selbst als Daten behandelt werden soll. Ein Funktionsaufruf wertet seine Argumente aus und bindet sie in der Reihenfolge der Parameter. Nur die erste Arrayposition kann einen Aufruf bezeichnen; spätere `@`-Werte werden nie als Infix- oder Postfixoperatoren interpretiert. `@define`, `@do` und `@pipe` sind keine Sprachformen dieses Kerns.

### Logische Variablen: `!X`

`"!X"`, `"!Person"` und `"!X_2"` erzeugen logische Variablenwerte. Die Form lautet `![A-Z][A-Za-z0-9_]*`; andere `!`-Strings bleiben normale Strings. Wiederholte Vorkommen desselben Namens innerhalb einer Auswertung sind derselbe Wert. Ein neuer oberster Interpreter-Aufruf und jeder Aufruf einer `@function` erzeugen einen frischen Namensbereich. `@let` und `@letrec` teilen den umgebenden Namensbereich. Bereits erzeugte Werte behalten ihre Identität, wenn sie gespeichert oder übergeben werden.

```python
from fjson import Interpreter, LogicVar

fjson = Interpreter()
x, again = fjson(["!X", "!X"])
assert isinstance(x, LogicVar) and x is again
assert fjson("!X") is not x
assert fjson(["@quote", "!X"]) == "!X"
```

`@quote` verhindert auch in verschachtelten JSON-Werten die Umwandlung: `["@quote", ["parent", "alice", "!X"]]` enthält danach den wörtlichen String `"!X"`. Ein nicht zitierter Term wie `["parent", "alice", "!X"]` enthält einen echten Variablenwert. `!_` als anonyme Variable ist noch nicht implementiert.

### Logikbibliothek

`@unify` baut ein Goal für zwei Terme auf. `@choice` und `@conj` kombinieren Goals; `@run` sucht bis zur angegebenen Anzahl von Lösungen und liefert die Werte eines Abfrageterms:

```json
["@run", 2, "!X",
  ["@choice",
    ["@unify", "!X", "alice"],
    ["@unify", "!X", "bob"]]]
```

Ergebnis: `["alice", "bob"]`. Die Bibliothek vereinigt Listen und Objekte strukturell, prüft den Occurs-Check und trennt Suchzweige. Jeder Funktionsaufruf gibt seinen inneren `!`-Namen einen frischen Geltungsbereich; so lassen sich Variablen einer mehrfach verwendeten Klausel frisch erzeugen. `@matcho` prüft partielle JSON-Objekte und unterstützt `@some`-Muster, `@membero` durchsucht Arrays, und `@patho` findet Werte oder Pfade. `@neqo`, `@ge` und `@project` unterstützen verzögerte Bedingungen und Berechnungen. Die genaue Semantik und Grenzen stehen in [LOGIC.md](LOGIC.md) und [LOGIC_JSON.md](LOGIC_JSON.md); [examples/fred.json](examples/fred.json) liefert verschachtelte Beispieldaten.

Ein minimales Programm zum Binden und Aufrufen der Funktion soll so aussehen:

```json
["@let",
  {"@inc": ["@function", ["@x"], ["@plus", "@x", 1]]},
  ["@inc", 41]]
```

Erwartetes Ergebnis: `42`.

## Verhältnis zum bisherigen FJ@

Der [eingefrorene Sprachkern](CORE.md) orientiert sich am bisherigen FJ@-Entwurf. Funktionen können übergeben und zurückgegeben werden; Aufrufe haben genau eine kanonische Präfixform. [FJ@nice](studio/README.md) übersetzt Pipeline-, Infix- und Postfixschreibweisen in diese Form. Diese Schreibweisen werden vom Basisinterpreter nicht erkannt. Weitergehende Metafunktionsregeln, externe Effekte, Tensoroperationen und die größere FJ@-Standardbibliothek gehören nicht zum Sprachkern 0.3. Externe Funktionen werden über die [Host-Policy](SECURITY.md) registriert und geprüft, ohne neue Sprachformen einzuführen.

`@plus` ist der Name für die Addition, wie im bisherigen FJ@-Entwurf. `@add` ist kein eingebauter Alias.

### JavaScript und TypeScript

Der eingefrorene Kern und die Logikbibliothek liegen auch als
[ES-Modul](js/fjson.mjs) für Node.js und Browser vor. Die
[TypeScript-Deklarationen](js/fjson.d.mts) beschreiben dieselbe JavaScript-
Implementierung; ein zweiter TypeScript-Interpreter ist nicht nötig.
Die [JavaScript-Dokumentation](js/README.md) erklärt Parser, Zahlenbereich
und die Unterschiede zwischen JSON-Text und direkt übergebenen Objekten.

Ein Node-Programm kann einen bereits vorhandenen JavaScript-Wert direkt
auswerten:

```js
import { Interpreter } from './js/fjson.mjs';

const fjson = new Interpreter();
console.log(fjson.eval([
  '@let',
  { '@inc': ['@function', ['@x'], ['@plus', '@x', 1]] },
  ['@inc', 41],
])); // 42
```

Für JSON-Text gibt es `fjson.run(source)`. Deklarationen bleiben für
weitere Aufrufe derselben Instanz erhalten. Die gemeinsamen Testfälle
stehen in [js/conformance.json](js/conformance.json) und werden von
Python und JavaScript ausgeführt. Die JavaScript-Version enthält keine
Datei-, Prozess- oder Netzwerk-Adapter.

### IDE: herunterladen und offline benutzen

Die [fjson-IDE als einzelne HTML-Datei](web/fjson-studio.html) enthält
Interpreter, Oberfläche und Styles vollständig. **Nur diese Datei herunterladen und per Doppelklick im Browser öffnen**;
ein Webserver, Paketmanager und eine Internetverbindung sind nicht nötig.
**New** öffnet sechs Tab-Typen: `json-data`, `fjson`,
`fjnice`, `fjson-shell`, `fjnice-shell` und `Doku`. Auf schmalen Displays
ist ein Tab sichtbar; pro 420 CSS-Pixel passt ein weiterer Arbeitsbereich
nebeneinander. Das gemeinsame Ergebnisfenster bleibt darunter; ab 1100
CSS-Pixeln steht daneben die Liste der globalen Sitzungsdefinitionen.
Der waagerechte und die senkrechten Trenner sind verstellbar. Run verwendet den fokussierten Tab.

Die Menüleiste steht vollständig in einer Zeile: **Run**, **File**, **New**, **Format**, **Misc**, **Help**. Settings enthält getrennte Layoutsteuerungen: Layout Upper begrenzt die gleichzeitig sichtbaren Editor-Tabs auf 1–12; Layout Lower zeigt 1–3 der Bereiche Results, Info und HTML nebeneinander. Offene Tabs und verfügbare Breite können die tatsächliche Zahl der oberen Fenster reduzieren. Der aktive untere Tab bestimmt das sichtbare Fenster. Vertikale Trenner zwischen den oberen Fenstern sind per Maus, Touch oder Pfeiltasten verschiebbar. Format bietet `fjson2fjnice`, `fjnice2fjson`, `format-fjson`, `format-fjnice`; kurze Ausdrücke bleiben kompakt, die Zielzeilenbreite ist standardmäßig 88. File bietet Load, Save, Load data und Save data. Load data lädt reines JSON in den aktiven Datentab oder öffnet einen neuen; Save data speichert den aktiven bzw. zuletzt verwendeten Datentab. Help bündelt Examples, Shell snippets, Tutorials, Doku und Handbook. Misc enthält Settings (Schriftgröße, Formatbreite, Fensterbreiten zurücksetzen), Reset session und Dark/Light theme. Das Theme wird lokal gespeichert, sofern der Browser dies erlaubt.

**Run** oder Strg/⌘+Enter führt den aktiven Code- oder Shell-Tab aus.
Bei einem Daten-Tab validiert Run ausschließlich JSON, bindet es als
`@data`, `@data2` usw. und zeigt den Datenwert an. Alle offenen
Daten-Tabs werden vor Programmausführungen erneut gebunden.
Die Toolbar formatiert Quelltext, übersetzt Code und Shell in neue Tabs
und öffnet oder speichert Dateien des aktiven Tab-Typs.

**Beispiele** enthält [73 FJSON-Lektionen und 72 fjnice-Beispiele](SHOWCASE.md).
**Shell-Snippets** lädt elf kurze Ausdrücke in einen Shell-Tab.
Das Tutorial bietet 43 Schritte. Datenbeispiele ersetzen den Inhalt von
`@data`. Doku und Handbuch sind offline verfügbar.

Die IDE behält globale Deklarationen innerhalb der aktuellen Sitzung.
„Sitzung zurücksetzen“ erstellt einen neuen Interpreter und leert die
Ausgabe. Der Code läuft lokal im Browser; Laden und Speichern
erfolgen durch die Browseroberfläche, nicht durch fjson-Capabilities.
Änderungen an den Quelldateien lassen sich mit
`node web/build-standalone.mjs` in die Einzeldatei übernehmen. Die
[Web-Dokumentation](web/README.md) erklärt beide IDE-Varianten.

Die modulare Entwicklungsvariante unter [web/index.html](web/index.html)
und die [Browser-Testseite](js/browser-test.html) laden Dateien per
ES-Modul. Sie lassen sich aus dem Repository mit
`python -m http.server 8000` unter `http://localhost:8000/web/`
beziehungsweise `http://localhost:8000/js/browser-test.html` öffnen.
Die Node-Prüfungen laufen mit `node js/test.mjs`,
`node js/test-showcase.mjs` und `node js/test-pages.mjs`; der letzte
Befehl prüft auch die Offline-IDE. `node js/test-fjnice-shared.mjs`,
`node js/sync-registry.mjs --check` und
`python -m unittest discover -s tests -p test_fjnice_shared.py` prüfen die
120 gemeinsamen fjnice-Fälle und die Registry.

### Effekte und Capabilities

Die Python-Anwendung kann native Funktionen mit einer Operations-ID und
Effekten wie `READ`, `WRITE`, `EXEC` oder `NETWORK` registrieren. Die
Standard-Policy verweigert solche Host-Aufrufe. Ein Aufruf ist nur erlaubt,
wenn alle benötigten Effekte freigegeben sind und ein passender Grant für
die genaue Operations-ID und Ressource vorliegt. Die Prüfung gilt auch über
Closures und `@apply`. Opt-in Adapter für Dateizugriff, Prozessaufrufe und
HTTPS sowie ihre Grenzen stehen in [SECURITY.md](SECURITY.md).

## Python-Schnittstelle und Ausführung

Die Laufzeit verwendet ausschließlich die Python-Standardbibliothek und benötigt Python 3.10 oder neuer. Liegt das Programm bereits als Python-Liste, -Dictionary oder anderer JSON-kompatibler Wert vor, wird die Interpreter-Instanz direkt aufgerufen. Eine Instanz behält Definitionen zwischen Aufrufen:

```python
from fjson import Interpreter

fjson = Interpreter()
result = fjson([
    "@let",
    {"@inc": ["@function", ["@x"], ["@plus", "@x", 1]]},
    ["@inc", 41],
])
assert result == 42
```

Eine globale Deklaration und ihre spätere Verwendung sind zwei Aufrufe derselben Instanz:

```python
fjson({"@inc": ["@function", ["@x"], ["@plus", "@x", 1]]})
assert fjson(["@inc", 41]) == 42
```

Python prüft dabei bereits die Syntax des Python-Quelltexts. Der Interpreter prüft zusätzlich, ob der übergebene Wert eine gültige FJ@-Form ist. In Python-Programmen schreibt man `True`, `False` und `None` statt `true`, `false` und `null`.

Für JSON-Text und `.json`-Dateien gibt es weiterhin `fjson.run(source)`. Diese Methode verwendet `json.loads` und weist doppelte Objektschlüssel zurück; ein eigener `json.loads`-Aufruf ist dafür nicht nötig. `fjson.eval(value)` bleibt als gleichwertige Methode für bereits eingelesene Werte verfügbar.

Aus dem Repository-Verzeichnis lässt sich eine JSON-Datei ausführen:

```powershell
python -m fjson examples/inc.json
python -m fjson examples/parent.json
python -B -m unittest discover -s tests
```

Das Kommando gibt das Ergebnis als JSON aus. Closures, logische Variablen und Goals sind Laufzeitwerte und nicht selbst JSON-serialisierbar; eine Datei mit einem solchen Ergebnis kann daher nicht als JSON ausgegeben werden. `@run` liefert für gebundene JSON-Terme dagegen JSON-kompatible Lösungen. `@quote` erhält JSON-Quellwerte als Daten. Die Auswertung ist durch konfigurierbare Schritt- und Tiefengrenzen beschränkt.

## Nächste Schritte

1. Weitere Funktionskombinatoren wie `@compose` und `@curry` auf dem Sprachkern aufbauen.
2. Die Logikbibliothek um verzögerte rekursive Regeln und faire Suche erweitern; anonyme Variablen und Klauseldatenbanken gesondert spezifizieren.
3. Die weitergehenden FJ@-Metafunktionsregeln getrennt vom Präfixkern spezifizieren und testen; die vorhandenen Python- und JS-Frontends durch gemeinsame Tests weiterentwickeln.
4. Host-Policies um Quoten und Ablaufzeiten erweitern, die Adapter gegen weitere Randfälle prüfen und numerische Kerne getrennt vom reinen Sprachkern ergänzen.

## Lizenz

Dieses Repository steht unter der [GNU General Public License Version 3](LICENSE).


Deklarationsobjekte wie `{x := 1, y := 2}` entsprechen unmittelbar FJSON-Objekten mit `@`-Schlüsseln. Sie können in `let({x := 1, y := 2}, x+y)` als lokale Bindungen verwendet werden. Normales JSON bleibt Daten; let und letrec erwarten ein Deklarationsobjekt.

## Studio HTML preview

The optional Studio host adapter provides local JSON DOM bindings, event callbacks and SVG plots in HTML tabs; see [web/DOM.md](web/DOM.md). Core 0.3 remains unchanged.

Der untere Bereich hat drei feste Tabs **Results | Info | HTML**. Info zeigt globale Definitionen auf jeder Bildschirmgröße. HTML ist eine gemeinsame Vorschau, kein oberer Editor-Tab. `render@dom` schaltet automatisch zur Vorschau; der aktive Editor bleibt unverändert. Der horizontale Trenner ist weiterhin verschiebbar.

## Experimental WebAssembly compiler

The dependency-free [numeric compiler](compiler/wasm/README.md) emits actual WASM bytes and WAT. Studio Misc → Settings → Execution backend → Auto enables guarded hybrid execution; Info shows the backend and timings. Unsupported expressions use the reference interpreter. Core 0.3 is unchanged.
