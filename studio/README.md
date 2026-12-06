# FJ@Studio — FJSON und fjnice

Die gemeinsame IDE befindet sich in [`web/`](../web/). Der fjnice-Compiler in [`fjnice.mjs`](fjnice.mjs) übersetzt in den eingefrorenen FJSON-Kern 0.3. Beide Editoren und die Shell verwenden die bestehende JavaScript-Referenzimplementierung; kein zweiter Interpreter.

## Benutzung

- **＋ FJSON**: nativer JSON-Code, **＋ fjnice**: lesbare Schreibweise.
- **⇄ Syntax**: Übersetzung in einen neuen Tab; das Original bleibt erhalten. Bei nicht direkt darstellbaren JSON-Formen verwendet die Rückübersetzung `core("...")` mit eingebettetem FJSON.
- Shell-Sprache unabhängig wählen. Globale Deklarationen sind in beiden Sprachen sichtbar; Daten-Tabs bleiben JSON.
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

Objektschlüssel müssen JSON-Strings sein, Werte sind beliebige Ausdrücke. Arrays, Objekte und die übrige fjnice-Syntax dürfen verschachtelt werden. Anführungszeichen unterscheiden Literale von Referenzen und Logikvariablen. Reine JSON-Objekte mit mindestens einem @-Schlüssel werden automatisch als Daten quotiert. Berechnete Werte in Objekten mit @-Schlüsseln sind im aktuellen Kern nicht darstellbar und werden deshalb mit einem Parserfehler abgelehnt; `x := e` bleibt die Deklarationssyntax. Wie der Referenzinterpreter lehnt fjnice doppelte Schlüssel und Zahlen außerhalb des unterstützten Bereichs ab. Die Rückübersetzung und der Pretty Printer unterstützen Objekte.

## Build und Tests

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Der vorhandene Pages-Workflow baut und testet die Einzeldatei einschließlich der neuen Syntax. Die Runtime bleibt ohne Datei-, Netzwerk- oder Prozess-Capabilities. Die Syntaxerweiterung ist kein formaler Sicherheitsbeweis; Lean-Verifikation und Worker-Isolation sind nicht Bestandteil dieser Änderung.
