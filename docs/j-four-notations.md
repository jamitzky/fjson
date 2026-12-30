# J in FJNice – aus kleinen Funktionen entstehen Programme

Angenommen, du möchtest den Mittelwert einer Messreihe berechnen.
Du brauchst die Summe und die Anzahl derselben Werte. Bei der nächsten
Messreihe möchtest du dieselbe Berechnung wiederverwenden. Genau hier
helfen J-Kombinatoren. Sie bauen aus vorhandenen Funktionen eine neue
Funktion. Die Daten kommen erst beim Aufruf dazu.

Wir wählen für jede Aufgabe eine kurze, gut lesbare Schreibweise.
Präfixaufrufe zeigen den Aufbau einer Funktion, Pipes führen durch
aufeinanderfolgende Schritte. Benannte Infixe und mathematische Symbole
passen gut zu zwei Operanden.

## Vorbereitung

Starte in Studio ein Beispiel aus J-Komposition, damit das Modul `j`
geladen wird. Nach einem Sitzungsreset musst du es erneut laden.
In der JavaScript-API übernimmt das der ModuleLoader. Siehe
[J_MODULE.md](../J_MODULE.md). Alle Beispiele sind direkt ausführbar.

## 1. Viele Werte zu einem Ergebnis

Eine Messreihe soll mit einer einzigen Operation gefaltet werden.
`insert@j` setzt eine dyadische Funktion zwischen die Werte. Die
Faltung läuft von links. Bei Subtraktion ist die Reihenfolge wichtig.

```fjnice
let({fold := @insert@j minus}, [10,3,2] | @fold)
```

Ergebnis `5`. Die Pipe liest sich von den Daten zur Berechnung.
Das entspricht `(10-3)-2`. Leere Listen haben hier kein neutrales
Element und führen zu einem Fehler.

## 2. Zwei Schritte als eine Funktion

Für die Quadratwurzel sollen negative Eingaben zuerst in ihren
Betrag umgewandelt werden. `atop@j` verbindet beide Funktionen.
Der benannte Infix zeigt die beiden Funktionen unmittelbar.

```fjnice
let({f := sqrt .atop@j. abs}, @f (-9))
```

Ergebnis `3`. Rechts wird zuerst ausgeführt. Die resultierende
Funktion lässt sich für weitere Eingaben wiederverwenden.

## 3. Zwei Wege für dieselben Daten

Der Mittelwert braucht die Summe und die Länge einer Liste.
`fork@j` baut beide Zweige und verbindet sie mit einer dyadischen
Funktion. Die Präfixform zeigt die drei Rollen direkt.

```fjnice
let({total := @insert@j plus},
    let({mean := @fork@j total divide length}, @mean [2,4,6,8]))
```

Ergebnis `5`. Der linke Zweig liefert 20, der rechte 4.
Die Division verbindet beide Ergebnisse.

## 4. Eigene Zweige kombinieren

Was ergibt das Quadrat einer Zahl abzüglich ihres Doppelten?
Beide Zweige bekommen dieselbe Zahl. Die Subtraktion verbindet sie
in der angegebenen Reihenfolge.

```fjnice
let({square := x -> x × x, double := x -> 2 × x},
    let({f := @fork@j square minus double}, @f 5))
```

Ergebnis `15`. Mit `plus` anstelle von `minus` erhältst du 35.
Für zwei Eingaben gibt es `fork2@j`, für einen einseitigen Zweig
`hook@j`.

## 5. Ein Array umformen

Bei einer Matrix vertauscht die Transposition Zeilen und Spalten.
Die Pipe macht die Verarbeitung der Daten sichtbar.

```fjnice
[[1,2,3],[4,5,6]] | @transpose@j
```

Ergebnis `[[1,4],[2,5],[3,6]]`. Für eine Kette kannst du weitere
Pipe-Stufen ergänzen.

## 6. Eine Funktion auf jedes Element anwenden

Du möchtest jeden Messwert quadrieren. `each@j` hebt die skalare
Funktion auf die Elemente der Liste. Die Pipe erhält die abgeleitete
Funktion als Ziel.

```fjnice
let({square := x -> x × x},
    let({squares := @each@j square}, [1,2,3] | @squares))
```

Ergebnis `[1,4,9]`.

## 7. Matrixprodukte

Ein Matrixprodukt kombiniert Zeilen und Spalten über das innere
Produkt. Die Bibliothek stellt dafür `matmul@j` bereit. Mit der
Präfixform stehen die beiden Matrizen direkt hinter der Operation.

```fjnice
@matmul@j [[1,2],[3,4]] [[1,0],[0,1]]
```

Ergebnis `[[1,2],[3,4]]`. Die Einheitsmatrix lässt die linke Matrix
unverändert.

## 8. Point-free Programming

Manchmal beschreiben wir eine Berechnung am einfachsten über ihre
Bausteine. Eine Funktion soll erst den Betrag bilden und anschließend
die Wurzel ziehen. Mit `atop@j` müssen wir den Eingabewert beim
Definieren der Funktion nicht benennen.

```fjnice
let({f := sqrt .atop@j. abs}, [0,4,9] | @map f _)
```

Hier entsteht eine Funktion aus zwei Funktionen. `each@j` wendet
sie auf jedes Listenelement an. Das Ergebnis ist `[0,2,3]`.

Auch der Mittelwert aus Abschnitt 3 ist point-free aufgebaut. Die
Eingabe geht automatisch an beide Zweige des Forks. Das spart eine
zusätzliche Lambda-Bindung und macht die Struktur der Berechnung
sichtbar. Bei komplexen Bedingungen oder mehreren unterschiedlich
verwendeten Eingaben kann ein benannter Parameter lesbarer sein.

## Weiterprobieren

Ändere die Messwerte in Abschnitt 3. Tausche in Abschnitt 4 die
mittlere Funktion aus. Drehe in Abschnitt 1 die Liste um und beobachte
die Wirkung der Links-Faltung.

Die Bibliothek liefert explizite Kombinatoren. Die automatische
Zerlegung beliebig langer J-Trains und vollständige Rank-Semantik
sind bisher nicht Bestandteil dieser Kombinatoren. Die Pipe folgt der
FJNice-Präzedenz. Bei gemischten Ausdrücken helfen Klammern.
