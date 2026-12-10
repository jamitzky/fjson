# 1. Warum noch eine Programmiersprache?

[← Teil I](README.md) · [Inhaltsverzeichnis](../README.md)

> Redaktionsstatus: erster Entwurf. Die Beispiele sind aus den dokumentierten Grundformen abgeleitet, noch nicht durch eine neue Handbook-CI geprüft.

## Eine gemeinsame Repräsentation

Wer ein wissenschaftliches Problem löst, wechselt häufig zwischen mehreren Sprachen: einer Formel für das Modell, einem Programm für die Berechnung, JSON für den Datenaustausch, einer Abfragesprache für Beziehungen und HTML für die Darstellung. Jede dieser Repräsentationen ist nützlich. Der Wechsel zwischen ihnen bringt jedoch zusätzliche Übersetzungen und Fehlerquellen mit sich.

FJ@ verfolgt einen anderen Ansatz. Es trennt die Bedeutung eines Programms von seiner Schreibweise. Menschen können FJ@nice lesen und schreiben; die portable Programmrepräsentation FJSON ist gültiges JSON. Beide Formen werden auf denselben Sprachkern zurückgeführt. Eine Bibliothek ergänzt diesen Kern, ohne ständig neue Schlüsselwörter einzuführen.

## Ein erstes Beispiel

Die Summe der ersten fünf Quadratzahlen (beginnend bei null) lässt sich mit drei Funktionen ausdrücken: range erzeugt die Zahlen, map quadriert sie, reduce summiert sie.

**FJ@nice**

```text
reduce(plus, map(x -> x*x, range(5)), 0)
```

**FJSON**

```json
["@reduce", "@plus",
  ["@map", ["@function", ["@x"], ["@times", "@x", "@x"]],
    ["@range", 5]], 0]
```

Erwartetes Ergebnis: `30`.

Die beiden Schreibweisen repräsentieren hier dieselbe Berechnung. FJSON legt ihre Baumstruktur offen; FJ@nice macht sie für Menschen kompakter. Das ist keine Garantie, dass beliebige JSON-Daten Programme sind: Erst die Auswertungsregeln bestimmen, was eine Referenz, ein Aufruf oder ein Datenwert ist. Quoting bewahrt Ausdrücke als Daten.

## Ein kleiner Kern, viele Denkweisen

Funktionen und Closures bilden die Grundlage. Darauf lassen sich Funktionen höherer Ordnung, J-artige Funktionskombinatoren und relationale Bibliotheken aufbauen. Logische Variablen erlauben es, nach passenden Belegungen zu fragen, statt nur bekannte Eingaben in Ausgaben zu verwandeln. JSON kann außerdem als Graph betrachtet werden, ohne seine Originalstruktur zu verändern.

Die Bibliotheken sind nicht alle gleich mächtig wie die Sprachen, aus denen sie Inspiration beziehen. Die aktuelle logische Suche ist beispielsweise auf bereits aufgebaute Goal-Bäume beschränkt. Ein gemeinsamer Kern macht Unterschiede sichtbar, er hebt sie nicht auf.

## Warum das für KI interessant ist

Eine strukturierte, portable Programmrepräsentation eröffnet die Möglichkeit, von einem Sprachmodell erzeugten Code vor der Ausführung zu untersuchen. Die Function Registry liefert zusätzlich Informationen über Funktionen und Effekte. Eine Host-Policy kann externe Operationen begrenzen. Das ist ein Ausgangspunkt für kontrollierte KI-Workflows, aber kein Beweis, dass erzeugte Programme sicher oder korrekt sind. Formale Verifikation und weitergehende agentische Integration sind Forschungsrichtungen.

## Zum Ausprobieren

Öffne FJ@Studio und ändere die obere Grenze im Beispiel von 5 auf 6. Welche Summe erwartest du? Vergleiche beide Schreibweisen. Lösung: 55.

## Merksatz

**Eine Semantik. Zwei Schreibweisen. Eine erweiterbare Bibliothek.**

Quellen: [Manifest](../../MANIFEST.md), [README](../../README.md), [Core 0.3](../../CORE.md), [Security](../../SECURITY.md).
