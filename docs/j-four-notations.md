# J mit FJNice lernen

Die J-Bibliothek lässt sich mit Präfixaufrufen, Pipes, benannten
Infixen und vorhandenen Symboloperatoren verwenden. Dieses Tutorial
nutzt die Funktionen aus `modules/j.fjsonl`. Die Notationen erzeugen
FJSON-Ausdrücke für denselben Interpreter.

## Vorbereitung

In Studio ein J-Beispiel unter J-Komposition ausführen. Dadurch lädt
Studio das Modul `j` in die Sitzung. Nach einem Reset erneut laden.
In der JavaScript-API übernimmt dies der ModuleLoader. Siehe
[J_MODULE.md](../J_MODULE.md). Die folgenden Beispiele können im
FJNice- oder Extend-Editor ausgeführt werden.

## 1. Falten mit insert

`insert@j` nimmt eine dyadische Funktion und liefert eine Funktion
für nichtleere Listen. Die Faltung erfolgt von links.

**Präfix**

```fjnice
let({fold := @insert@j minus}, @fold [10,3,2])
```

Ergebnis `5`. Der Name `minus` ist hier eine Funktionsreferenz.

**Pipe**

```fjnice
let({fold := @insert@j minus}, [10,3,2] | @fold)
```

Ergebnis `5`. Die Pipe übergibt die Liste an die abgeleitete Funktion.

**Benannter Infix**

```fjnice
10 .minus. 3
```

Ergebnis `7`. Der Infix ruft die dyadische Funktion direkt auf.
Für eine vollständige Faltung verwende den abgeleiteten einstelligen
Aufruf oder die Pipe oben.

## 2. Verkettung mit atop

`atop@j` komponiert zwei einstellige Funktionen. Zuerst wird die
rechte Funktion ausgeführt.

**Präfix**

```fjnice
let({f := @atop@j sqrt abs}, @f (-9))
```

Ergebnis `3`.

**Benannter Infix**

```fjnice
let({f := sqrt .atop@j. abs}, @f (-9))
```

Ergebnis `3`. Der qualifizierte Name kann zwischen den Punkten stehen.

**Pipe**

```fjnice
(-9) | abs | sqrt
```

Ergebnis `3`. Hier werden die Werte direkt weitergereicht.

## 3. Fork und Mittelwert

Ein Fork berechnet zwei Zweige mit derselben Eingabe. Die mittlere
Funktion verbindet die Ergebnisse. `fork2@j` verwendet zwei Eingaben
für beide Zweige.

**Präfix**

```fjnice
let({total := @insert@j plus},
    let({mean := @fork@j total divide length}, @mean [2,4,6,8]))
```

Ergebnis `5`.

**Pipe**

```fjnice
let({total := @insert@j plus},
    let({mean := @fork@j total divide length}, [2,4,6,8] | @mean))
```

Ergebnis `5`.

**Benannter und symbolischer Infix**

```fjnice
let({total := @insert@j plus},
    (total([2,4,6,8])) .divide. (@length [2,4,6,8]))
```

```fjnice
let({total := @insert@j plus},
    (total([2,4,6,8])) ÷ (@length [2,4,6,8]))
```

Beide ergeben `5`. Diese Ausdrücke zeigen die beiden Zweige des
Forks einzeln. Für eine wiederverwendbare Funktion eignet sich
`fork@j`.

## 4. Eigene Funktionen im Fork

```fjnice
let({square := x -> x*x, double := x -> 2*x},
    let({f := @fork@j square plus double}, @f 5))
```

Ergebnis `35`. Links entsteht 25, rechts 10.

```fjnice
let({square := x -> x*x, double := x -> 2*x},
    let({f := @fork@j square minus double}, @f 5))
```

Ergebnis `15`. Die Reihenfolge der Zweige ist für die Subtraktion
wichtig.

## 5. Symbole in den Zweigen

```fjnice
let({f := x -> x × x}, @f 5)
```

Ergebnis `25`. `×` und `÷` sind vorhandene FJNice-Aliase für
Multiplikation und Division. Sie bezeichnen keine neuen J-Kombinatoren.

## 6. Arrays bearbeiten

```fjnice
@transpose@j [[1,2,3],[4,5,6]]
```

Ergebnis `[[1,4],[2,5],[3,6]]`.

```fjnice
[1,2,3,4] | @reverse@j
```

Ergebnis `[4,3,2,1]`.

```fjnice
let({square := x -> x × x},
    let({eachSquare := @each@j square}, [1,2,3] | @eachSquare))
```

Ergebnis `[1,4,9]`. `each@j` liefert eine Funktion. Der Ausdruck
nach der Pipe wendet diese Funktion auf die Liste an.

## Übungen

1. Ersetze in der Faltung `minus` durch `plus`. Erwartet wird 15.
2. Ersetze im Fork `plus` durch `minus`. Prüfe das Ergebnis 15.
3. Transponiere `[[1,2],[3,4]]` und führe danach `reverse@j` aus.

## Grenzen

Die Bibliothek stellt explizite Kombinatoren bereit. Die automatische
Zerlegung beliebig langer J-Trains und vollständige J-Rank-Semantik
sind bisher nicht implementiert. Die Pipe folgt der FJNice-Präzedenz.
Klammern machen die Reihenfolge bei gemischten Ausdrücken deutlich.
