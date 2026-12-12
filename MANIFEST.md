# FJ@ — Sprachmanifest für FJSON und FJ@nice

**Eine Semantik. Zwei Schreibweisen. Eine erweiterbare Bibliothek.**

FJ@ soll eine gemeinsame ausführbare Sprache für Menschen, Maschinen und
Sprachmodelle sein. Die Sprache soll nicht dadurch mächtiger werden, dass
ihre Grammatik immer größer wird, sondern dadurch, dass sich wenige
Grundkonzepte mit einer wachsenden Bibliothek kombinieren lassen.

## 1. JSON ist das Fundament

FJSON verwendet JSON als Quellformat und zugleich als portable
AST-Repräsentation. Zahlen, Strings, Arrays und Objekte bilden sowohl
Daten als auch Programme. Die Bedeutung entsteht durch die festgelegte
Auswertung, nicht durch eine zusätzliche Grammatik für jede Operation.

Code kann als Daten gespeichert, untersucht, erzeugt, übertragen und
transformiert werden. `@quote` trennt Daten von auszuführenden Ausdrücken.
Nicht jeder Laufzeitwert (etwa eine Closure) ist selbst JSON-serialisierbar.

Deklarationsobjekte sind geordnet; ihre Reihenfolge darf bei der
Verarbeitung nicht verlorengehen. Doppelte Schlüssel sind Fehler.

## 2. Der Kern bleibt klein und stabil

[Core 0.3](CORE.md) ist eingefroren. Seine neun reservierten Formen sind
`@quote`, `@function`, `@let`, `@letrec`, `@if`, `@and`, `@or`,
`@try` und `@apply`. Referenzen, Deklarationen und Auswertungsregeln
sind in [GRAMMAR.ebnf](GRAMMAR.ebnf) und [SEMANTICS.md](SEMANTICS.md)
festgelegt. Funktionen sind lexikalische Closures und können als Werte
übergeben und zurückgegeben werden.

Jede Erweiterung der Oberflächensyntax muss sich in Core 0.3 und
gewöhnliche Bibliotheksaufrufe übersetzen lassen. Unicode-Namen und
Operatortabellen ändern weder den Auswerter noch die Kernversion.
Eine absichtliche Änderung der Kernsemantik erfordert eine neue,
ausdrücklich benannte Kernversion.

## 3. FJ@nice ist syntaktischer Zucker, keine zweite Sprache

FJ@nice ist eine kompakte, mathematisch lesbare Oberfläche für FJSON.
Jedes akzeptierte Programm wird vor der Ausführung in einen FJSON-AST
übersetzt. Es gibt keinen eigenständigen FJ@nice-Interpreter.

| FJ@nice | FJSON |
| --- | --- |
| `x` | `"@x"` |
| `x := 1` | `{"@x":1}` |
| `{x := 1, y := 2}` | `{"@x":1,"@y":2}` |
| `f(a,b)` | `["@f",a,b]` |
| `a .f. b` | `["@f",a,b]` |
| `!X === 1` oder `!X ≡ 1` | `["@unify","!X",1]` |
| `a .And. b` oder `a ∧ b` | `["@conj","@a","@b"]` |
| `a + b` | `["@plus",a,b]` |
| `x\|f` | `["@f",x]` |
| `x -> e` | `["@function",["@x"],e]` |
| `a[i]` | `["@get",a,i]` |
| `let({x := 1}, x)` | `["@let",{"@x":1},"@x"]` |

`letrec` verwendet dieselbe Objektform. `do ... end` ist Zucker für
die sequenzielle Auswertung einer Liste mit Rückgabe des letzten Werts,
gekapselt in einer parameterlosen Closure für einen lokalen
Geltungsbereich. Der Compiler berechnet den nichtnegativen letzten
Index; ein leerer Block liefert `null`.

Normale JSON-Daten bleiben FJ@nice-Daten, auch bei zitierten
`@`-Schlüsseln oder Referenz- und Logikvariablen-ähnlichen Strings.
Deklarationen werden ausdrücklich durch `:=` geschrieben.

Wir bevorzugen wenige orthogonale Regeln und eine kanonische Schreibweise
je Konstrukt. Überflüssige historische Varianten sollen entfallen.
Ein explizites `core(...)` bewahrt FJSON-Formen, die sich nicht direkt
in der Oberflächensyntax ausdrücken lassen.

## 4. Neue Funktionalität gehört in die Bibliothek

Die Grammatik soll nicht mit der Zahl der Bibliotheksfunktionen wachsen.
Arithmetik, Logik, Graphen, Statistik, Tensorrechnung, automatische
Differentiation, HPC und KI sind Domänen von Funktionen und Modulen,
nicht von neuen Schlüsselwörtern.

Präfix, benannter Infix und Postfix sind Aufrufnotationen. Ein neuer
Name benötigt keine Änderung des Parsers. Mathematische Operatoren sind
Aliase benannter Dyaden; sie können über lexikalische Bindungen
umdefiniert werden. Typabhängige Auswahl ist mit `dispatch` eine
Bibliotheksfunktion, keine neue Sprachform.

```text
let({
  add := plus,
  plus := min,
  times := add
}, (2 + 3) * 4)
```

Dieser Ausdruck ergibt 6 in der lokalen tropischen Algebra. Die
Oberflächensyntax bleibt dieselbe, nur die Bindung der Funktionen ändert
sich.

Neue Syntax ist nur zu rechtfertigen, wenn sie einen wesentlichen,
allgemeinen Lesbarkeitsgewinn bringt und vollständig auf den vorhandenen
Kern abbildbar ist. Eine neue Fachfunktion allein ist kein Grund.

## 5. Die Bibliothek beschreibt sich selbst

Die [Function Registry](fjson/function_registry.json) ist die gemeinsame
maschinenlesbare Beschreibung der Kernformen und registrierten
Standardfunktionen. `doku()`, `doku("map")` und
`doku("suche", "matrix")` ermöglichen Entdeckung zur Laufzeit.

Neue Standardfunktionen sollen ihre Argumentzahl, Parameter, Rückgabewerte,
Bedeutung, Effekte und soweit sinnvoll Beispiele und algebraische
Eigenschaften dokumentieren. Unbekannte oder indirekte Eigenschaften
werden nicht als bewiesen dargestellt.

Metadaten sind weder ein statisches Typsystem noch ein Sicherheitsbeweis.
Algebraische Identitäten gelten nur in ihrem angegebenen Wertebereich;
insbesondere begründen sie keine beliebige Gleitkomma-Reassoziation.

## 6. Eine Semantik für alle Implementierungen

Python, JavaScript und künftige Backends verwenden denselben Kern.
Gemeinsame Konformitätstests prüfen die Übersetzung, Ergebnisse und Fehler.
Formatter dürfen den AST nicht ändern; die Rückübersetzung soll einen
strukturell äquivalenten AST einschließlich der relevanten
Bindungsreihenfolge erzeugen, andernfalls wird FJSON explizit eingebettet.

Optimierungen müssen beobachtbare Auswertungsreihenfolge, Bindungen,
Fehler, Kurzschluss und Effekte erhalten. Eine andere Host-Sprache oder
Hardware ist kein Grund für eine andere Sprachsemantik.

## 7. Sicherheit durch explizite Grenzen

JSON allein macht Programme nicht sicher. Der explizite AST macht sie
jedoch analysierbar. Der Kern enthält keine impliziten Datei-, Prozess-
oder Netzwerkoperationen. Externe Effekte werden ausschließlich durch
den Host registriert und freigegeben; standardmäßig sind sie verboten.

Jeder tatsächliche Aufruf muss die geltenden Capability- und
Ressourcengrenzen respektieren, auch über Closures, Dispatch und
`@apply`. Ein Sicherheits- oder Ressourcenfehler darf nicht durch
`@try` zum gewöhnlichen Auswertungsfehler werden.
Siehe [SECURITY.md](SECURITY.md).

## 8. Eine Sprache für Menschen und LLMs

Ein LLM soll eine kleine, stabile Grammatik lernen und die Bibliothek
bei Bedarf über ihre Registry erkunden können. Es kann wahlweise
FJ@nice schreiben oder unmittelbar den FJSON-AST erzeugen.

Die Hypothese, dass diese Architektur weniger Tokens, weniger
Syntaxfehler und bessere semantische Korrektheit bei kleinen Modellen
ermöglicht, soll anhand reproduzierbarer Benchmarks geprüft werden.
Kleine Syntax ist kein Beweis für einfache Semantik oder korrektes
Denken.

Formale Verifikation (etwa durch Lean), AST-Analyse und Optimierung
sowie Übersetzung auf verschiedene Hardwarebackends sind Entwicklungsziele.
Sie müssen jeweils die Kernsemantik nachweisbar erhalten. Sie gelten
nicht allein durch dieses Manifest als implementiert oder bewiesen.

## 9. Werkzeuge dienen der Sprache

FJ@Studio zeigt und übersetzt beide Darstellungen, verwendet aber
dieselbe Referenzruntime. Die IDE soll lokal und ohne Netzwerk benutzbar
sein; ihre gesonderten Distributionsregeln stehen im
[Studio-Manifest](web/DESIGN-MANIFEST.md).

Dokumentation, Registry, Beispiele, Compiler und gemeinsame Tests
sollen zusammen gepflegt werden. Eine neue Bibliotheksfunktion muss
nicht zu einer neuen Sprache führen.

## Entscheidungsregel für jede Erweiterung

1. Kann die Idee mit vorhandenen Funktionen und Komposition ausgedrückt werden?
2. Wenn nicht: Reicht eine neue Bibliotheksfunktion oder ein Modul?
3. Falls Syntax tatsächlich nötig ist: Lässt sie sich eindeutig und
   vollständig in den bestehenden FJSON-Kern übersetzen?
4. Bleiben Auswertungssemantik, Portabilität und Sicherheitsgrenzen
   erhalten, und gibt es gemeinsame Tests und Dokumentation?

Erst wenn diese Fragen beantwortet sind, gehört eine Erweiterung in FJ@.

**Die Grammatik bleibt klein. Die Bibliothek wächst. Die Semantik bleibt
gemeinsam.**
