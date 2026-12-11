# 1. Warum noch eine Programmiersprache?

[← Teil I](README.md) · [Inhaltsverzeichnis](../README.md)

> Erweiterter Lehrtext; Beispiele sind in der gemeinsamen Handbook-Testsammlung erfasst. Der CI-Status ist separat zu prüfen.

## Vom Problem zur ausführbaren Beschreibung

Ein Physiker beschreibt eine Messreihe zunächst mathematisch, ein Entwickler schreibt eine Auswertung, ein Webdienst überträgt JSON und eine Datenbank verarbeitet Abfragen. Diese Werkzeuge sind nicht austauschbar. Dennoch wiederholt sich eine Aufgabe: Eine Struktur muss von einer Repräsentation in eine andere übersetzt werden, bevor der nächste Verarbeitungsschritt beginnen kann.

FJ@ setzt an dieser Übersetzungsgrenze an. Die Sprache verwendet JSON als portable Darstellung ihrer Programme und FJ@nice als lesbare Oberfläche. Die Architektur ähnelt der Trennung zwischen Quellsprache und abstraktem Syntaxbaum in einem Compiler. Der Unterschied ist, dass der Syntaxbaum hier selbst das dokumentierte, öffentliche Quellformat ist.

Das Ziel ist nicht, Python, SQL, J oder Prolog vollständig zu ersetzen. Das Ziel ist ein gemeinsamer, kleiner Auswertungskern, über dem unterschiedliche Programmierparadigmen als Bibliotheken angeboten werden können.

## Eine Rechnung in drei Schritten

Betrachten wir die Summe der Quadrate von 0 bis 4. In mathematischer Notation ist das die endliche Summe von k² für k = 0, 1, 2, 3, 4. Man kann einen Akkumulator in einer Schleife aktualisieren oder die Rechnung in drei Transformationen zerlegen.

- range(5) erzeugt [0,1,2,3,4].
- map wendet die Quadratfunktion auf jedes Element an.
- reduce beginnt bei 0 und addiert die fünf Quadratzahlen nacheinander.

Die Funktion x -> x*x ist ein Wert, der an map übergeben wird. plus ist ebenfalls ein Funktionswert. Damit beschreiben wir nicht den Zustand einer Schleifenvariablen, sondern die Zusammensetzung einer Berechnung.

### Beispiel 01-square-sum

**FJ@nice**

```text
reduce(plus, map(x -> x*x, range(5)), 0)
```

**FJSON**

```json
["@reduce","@plus",["@map",["@function",["@x"],["@times","@x","@x"]],["@range",5]],0]
```

Erwartetes Ergebnis: `30`.


Der JSON-Baum macht dieselbe Struktur sichtbar: Der äußere Aufruf ist reduce, sein zweites Argument ist das Ergebnis von map. Dessen zweites Argument wiederum entsteht durch range. Man kann diese Struktur maschinell untersuchen, ohne aus einer Zeichenkette erst die Operatorpräzedenz rekonstruieren zu müssen.

## Was bedeutet das für unterschiedliche Paradigmen?

Funktionale Programmierung komponiert Funktionen. J-artige Kombinatoren komponieren ganze Rechenwege. Relationale Programme stellen Fragen nach passenden Belegungen. Graphnavigation betrachtet JSON-Strukturen als gerichtete Kanten. Diese Paradigmen haben unterschiedliche Semantiken, können aber dieselben JSON-Quellformen und Funktionswerte verwenden.

Der kleine Kern ist eine bewusste Beschränkung: Eine rekursive Logikdatenbank, automatische Array-Liftung und eine vollständige symbolische Algebra sind damit nicht automatisch vorhanden. Die Bibliothek muss jede solche Fähigkeit ausdrücklich implementieren und testen.

## Übung

Ändere die obere Grenze auf 6. Warum ist die neue Summe nicht 30 + 36?

## Lösung

range(6) enthält 0 bis 5, nicht 6. Es kommt genau der Summand 25 hinzu.

### Beispiel 01-square-sum-next

**FJ@nice**

```text
reduce(plus, map(x -> x*x, range(6)), 0)
```

**FJSON**

```json
["@reduce","@plus",["@map",["@function",["@x"],["@times","@x","@x"]],["@range",6]],0]
```

Erwartetes Ergebnis: `55`.


## Merksatz

**Eine Semantik. Zwei Schreibweisen. Eine erweiterbare Bibliothek.**

## Quellen und Vertiefung

- [Manifest](../../MANIFEST.md)
- [README](../../README.md)
- [Core 0.3](../../CORE.md)
- [Semantik](../../SEMANTICS.md)
- [Security](../../SECURITY.md)
