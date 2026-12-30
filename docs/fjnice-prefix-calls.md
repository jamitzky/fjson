# fjson@extend — Sprachtyp, FJNice-Präfixnotation und Studio-Terminal

**Geplant · Entwurf 0.2 · 30.12.2026 · FJSON Core 0.3**

Diese Spezifikation beschreibt einen Vorschlag für Editor, Skripte und die geplante iFJNice-Shell. Alle Beispiele sind Sollverhalten. Der erste Implementierungsschritt ist P01.

## Zielbild

`fjson@extend` ist der Name der kompakten Präfixdarstellung von FJSON. Studio bietet sie gleichberechtigt mit FJSON und FJNice als eigenen Sprachtyp an. Die Präfixsyntax ist zugleich Teil von FJNice. Beide verwenden dieselben Parserregeln für Präfixaufrufe und denselben Interpreter. Das Terminal iFJNice führt erweitertes FJNice aus. Jeder Terminalausdruck lässt sich bei gleichem Sitzungszustand unverändert im FJNice-Editor ausführen.

### Referenzbeispiel für die vollständige Darstellung

```text
@let {inc: (@function [x] (@plus x 1))} (@inc 41)
```

```json
["@let", {"@inc": ["@function", ["@x"], ["@plus", "@x", 1]]}, ["@inc", 41]]
```

Beide Formen sollen 42 ergeben. In der Bindungstabelle von `@let` und `@letrec` wird `inc` zu `"@inc"`. Die Parameterliste von `@function` enthält Referenznamen. In Datenobjekten bleibt `{"inc":41}` ein Objekt mit dem Schlüssel `"inc"`. Der Übersetzer muss diese Kontexte unterscheiden. Die bisherige FJNice-Schreibweise `let({inc := x -> x+1}, inc(41))` bleibt gültig.

Das Ziel für jedes gültige Core-Programm P ist strukturelle Gleichheit nach `parseExtend(formatExtend(P)) = P`. Prüffälle umfassen alle Kernformen, leere Listen, zitierte Daten, ungewöhnliche Namen und verschachtelte Bindungen. Für nicht direkt darstellbare Bäume zuerst den bestehenden `core(...)`-Mechanismus prüfen. Die kompakte Darstellung ist ein eigenes Editorformat. Ein zusätzlicher Übersetzungsschritt über Text ist zur Ausführung nicht erforderlich.

## Entscheidung für die gemeinsame Präfixsyntax

`@f a b` schreibt denselben Aufruf wie `f(a,b)`. Nach einer Pipe darf dieselbe Schreibweise stehen. Der Parser braucht weder ein Funktionsregister noch Informationen über die Stelligkeit. Ein ungeklammerter innerer Präfixaufruf ist immer das letzte Argument seines äußeren Präfixaufrufs.

```fjnice
@times (@plus 1 2) 3
@times (1+2) 3
@plus 1 2 | @times 3
@plus 1 2 | times(3)
```

Alle vier Zeilen ergeben einzeln `["@times",["@plus",1,2],3]` und damit 9. Der Rückübersetzer darf die gewöhnliche Aufruf- oder Infixnotation wählen.

## Syntax und Grenzen

```ebnf
prefix    = "@", name, { gap, argument } ;
argument  = atom | prefix ;
atom      = primary, { adjacentIndex } ;
pipeStage = "|", ( existingPipeTarget | prefix ) ;
```

Die Grammatik ergänzt die [bestehende FJNice-Syntax](../studio/README.md). `primary` umfasst hier Literale, Namen, gewöhnliche Aufrufe, Arrays, Objekte und geklammerte Ausdrücke. Lambda- und Infixausdrücke als Argumente klammern. Für v0.1 sind gewöhnliche aufrufbare Namen vorgesehen. Sonderformen mit eigener Grammatik wie `let` und `do` behalten ihre Schreibweise.

1. `@` steht unmittelbar vor einem Namen. Die bisherigen Bezeichner mit internem `@` und Strings bleiben unverändert. `@pwd` bedeutet `pwd()`, `pwd` bleibt eine Referenz.
2. Zwischen Argumenten steht Leerraum. Nur innerhalb dieser Argumentliste entscheidet der Abstand über den Anschluss. `@f A(B)` übergibt einen Aufruf, `@f A (B)` zwei Argumente. `@f A[0]` übergibt einen Indexzugriff, `@f A [0]` zwei Argumente. Für den Index des Gesamtergebnisses schreibt man `(@f A)[0]`.
3. Namen sind Referenzen. `@matmul A A` erzeugt `["@matmul","@A","@A"]`. Strings brauchen Anführungszeichen wie in `@ls "*.json"`. Keine implizite Dateisuche, Variablensubstitution oder Ausführung von Text.
4. Ein Komma gehört der umgebenden Liste, dem Objekt oder dem gewöhnlichen Aufruf. Es schließt alle offenen Präfixaufrufe auf dieser Klammerungsebene. Schließende Klammern, Ausdrucksende, Infixoperatoren und die Pipe begrenzen den Aufruf ebenfalls. In verschachtelten Klammern gelten die Regeln jeweils neu.
5. Als konservative Vorgabe für P01 gelten negative Argumente in Klammern. `@plus 1 -2` liest sich als `plus(1)-2`. Diese Form scheitert an der Stelligkeit. `@plus 1 (-2)` ergibt −1. Keine neue Minusregel ohne separate Entscheidung.
6. Zeilenumbrüche folgen im Skript der vorhandenen Leerraumregel. Die Shell entscheidet separat, wann sie eine vollständige Eingabe abschickt. Mehrzeilige Tests für offene Klammern und Pipes vor Freigabe festlegen.

## Warum das Komma keine neue Bedeutung erhält

| Eingabe | Bindung |
|---|---|
| `@times @plus 1 2, 3` | Syntaxfehler auf oberster Ebene. Hinweis auf `@times (@plus 1 2) 3` |
| `[@times @plus 1 2, 3]` | `[times(plus(1,2)),3]`. Zwei Elemente, der erste Aufruf hat zu wenige Argumente |
| `[@times (@plus 1 2) 3]` | Ein Element, Ergebnis `[9]` |
| `f(@g @h 1, 2)` | `f(g(h(1)),2)` |
| `@f @g 1 2 3` | `f(g(1,2,3))` |
| `@f (@g 1 2) 3` | `f(g(1,2),3)` |

## Pipe und Platzhalter

`x | @f a b` übernimmt exakt die Einsetzungsregeln von `x | f(a,b)`. Ohne Platzhalter kommt der Eingang nach vorn. Ein direktes `_` bestimmt die Position. Mehrere direkte Platzhalter verwenden die vorhandene frische lokale Bindung, damit der Eingang nur einmal ausgewertet wird. Keine Suche in verschachtelten Argumenten. `x | f` bleibt gültig. `x | f a` wird nicht eingeführt.

```fjnice
@range 4
    | @map (x -> x*x) _
    | @reduce plus _ 0
```

Ergebnis 14. Bei `reduce` stehen Funktion, Array und Startwert in genau dieser Reihenfolge. Eine Pipe nach einer Präfixkette bezieht sich auf den ganzen Aufruf. `@plus 1 @times 2 3 | negate` ergibt −7.

## Testmatrix für beide Übersetzer

`plus` ist der Name der Addition im Kern. `add` ist im Beispiel lokal gebunden. Ausdrücke in Arrays und Objekten sind FJNice-Quelltext. Reine JSON-Daten behalten ihre bisherige Behandlung.

| Eingabe | Erwartung |
|---|---|
| `let({add := plus}, @add 1 1)` | 2 |
| `[@plus 1 2,@times 3 4]` | `[3,12]` |
| `{"v":[@plus 1 2,@plus 3 4],"n":@range 3 \| length}` | `{"v":[3,7],"n":3}` |
| `["@plus",1,2]` | Datenarray mit literalem String |
| `[@plus 1 2]` | `[3]` |
| `times(@plus 1 2,4)` | 12 |
| `map(x -> @plus x 1,[1,2,3])` | `[2,3,4]` |
| `let({f := x -> @plus x 1}, @f @f 3)` | 5 |
| `let({A := [4,5]}, @plus A[0] 1)` | 5 |
| `@plus 1 2 * 3` und `@plus 1 (2*3)` | 9 und 7 |
| `1 + 2 \| @times 4` und `(1+2) \| @times 4` | 9 und 12, bestehende Pipe-Präzedenz |
| `5 \| @minus 2` und `5 \| @minus 2 _` | 3 und −3 |
| `3 \| @times _ _` | 9, nur eine Eingangsbindung |
| `@plus 1 2 \| @times 4 \| negate` | −12 |
| `@`, `@ plus 1 2`, `@ls *` | Syntaxfehler mit Position |

## Implementierungsplan

- [ ] **P01 – Vertrag und Tests.** In [gemeinsamen Fixtures](../tests/fjnice_shared.json) erwartete Syntaxbäume, Werte, Parse- und Laufzeitfehler getrennt erfassen. Dazu Abstände, Unicode-Infixe, Namen mit internem `@`, leere Aufrufe, Klammergrenzen, ungültige Zeichen und tiefe Verschachtelung prüfen. Offene Details zu Zeilenumbrüchen und Sonderformen dokumentieren.
- [ ] **P02 – Parser.** [JavaScript](../studio/fjnice.mjs) und [Python](../fjson/fjnice.py) um Präfixaufrufe erweitern. Tokenpositionen für Abstände verwenden. Bestehende Namensauflösung, Literalschutz und Pipe-Einsetzung wiederverwenden. Beide Parser müssen identische Bäume erzeugen.
- [ ] **P03 – Formatierung und Studio.** Kein Abstand zwischen `@` und Name. Semantische Abstände bei `A (B)` und `A [0]` erhalten. Syntaxhighlighting, Fehlermeldungen, Editor und Shell prüfen. Formatierung und Rückübersetzung müssen beim erneuten Parsen denselben Baum ergeben.
- [ ] **P04 – Abnahme.** `node js/test-fjnice-shared.mjs` und `python -m pytest tests/test_fjnice_shared.py` ausführen. Bestehende Tests und neue Matrix müssen grün sein. Studio im Browser und offline prüfen. Referenz, Handbook und Beispiele erst zur Implementierung aktualisieren.

## Vorversuch und Abgrenzung

Ein lokaler JavaScript-Prototyp auf Stand `37aa181` bestand die 153 vorhandenen gemeinsamen Fälle. Der Formatter trennte bei einem neuen Beispiel `@` vom Namen. Die Python-Parität und die gesamte neue Matrix sind noch offen. Der Prototyp ist nicht Bestandteil dieses Vorschlags.

Die Präfixsyntax verändert weder Core 0.3 noch den Interpreter. `@time @matmul A B` beschreibt zunächst nur eine Aufrufstruktur. Für eine Zeitmessung vor Auswertung wäre separat eine verzögerte Auswertung oder der optionale Präprozessor FJSON@macro nötig. Makros sind keine Voraussetzung für das Terminal.


## Studio und Terminal

- [ ] **E01 – Vollständigkeit.** Nach P01–P04 die Kernformen einschließlich `@let`, `@letrec`, `@quote` und `@function` in beiden Parsern abdecken. Das Referenzbeispiel muss exakt den angegebenen Baum liefern. Die Rückübersetzung mit dem Core-Testkorpus prüfen.
- [ ] **E02 – Gleichberechtigter Sprachtyp.** `New → fjson@extend` öffnet einen eigenen Code-Tab. Öffnen, Dateizuordnung, Speichern, Wiederherstellen, Run, Format, Syntaxfarben, Fehlerpositionen, Beispiele und Hilfe integrieren. Konvertierung zwischen FJSON, fjson@extend und FJNice über den gemeinsamen FJSON-Baum in neue Tabs. Dateiendung vor Implementierung festlegen.
- [ ] **T01 – Terminalfenster.** Eigenes andockbares Fenster neben oder unter dem Editor. Monospace-Schrift, Prompt mit Arbeitsverzeichnis, fortlaufende Ausgabe und scrollbarer Verlauf. Enter führt vollständige Eingaben aus, offene Klammern zeigen einen Folgeprompt. Pfeiltasten für History, Ctrl+R für Suche, Tab für Namen und Pfade, Ctrl+L zum Leeren, Ctrl+C zum Abbrechen. Abbruch laufender Berechnungen mit der vorhandenen Ausführungsumgebung prüfen. Editor und Terminal teilen Definitionen und Studio-Dateien.
- [ ] **T02 – Basisbefehle.** Als gewöhnliche aufrufbare Funktionen über die vorhandenen Studio-Dienste bereitstellen. Bereits belegte Namen vorab prüfen. `pwd`, `cd`, `ls` und `tree` für Navigation, `cat` und `echo` für Ausgabe, `mkdir`, `cp`, `mv` und `rm` für Dateien, `help`, `history` und `clear` für die Sitzung. `ls` gibt eine Liste zurück. Nur die jeweilige Funktion interpretiert Muster. Schreibzugriffe respektieren die vorhandenen Berechtigungen. Keine Weiterleitung an eine Betriebssystem-Shell.
- [ ] **T03 – Abnahme.** Das folgende Szenario im Terminal und im FJNice-Editor mit identischem Testbestand ausführen. Pfade, Ergebnisse und Fehler müssen übereinstimmen. Verlauf, Tastatursteuerung, Offline-Betrieb und Wiederherstellung im Browser testen.

```fjnice
@pwd
@cd "examples"
files := @ls "*.json"
files | length
@ls "*.json" | length
@plus 1 2 | @times 3
```

Bei zwei passenden Dateien liefern beide Zählungen 2 und die letzte Zeile 9. Ein fehlgeschlagenes `cd` lässt das Arbeitsverzeichnis unverändert. Eine neu definierte Funktion `inc := x -> x+1` muss sofort mit `@inc 41` aufrufbar sein.

Die Bedienung orientiert sich an Bash. Die einzige Eingabesprache im Terminal ist erweitertes FJNice. Es gibt keinen zweiten Shell-Parser, keinen impliziten Modus für `ls *` und keine eigene Pipe-Semantik. `@ls "*"` und `ls("*")` rufen dieselbe Funktion auf.
