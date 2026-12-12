# FJSON für IPython und Jupyter

Version 0.2 enthält zwei eigenständige Jupyter-Kernel und die IPython-Magics.
Alle drei nutzen den Python-Interpreter aus diesem Repository. Für gemischte
Notebooks mit NumPy bleiben die Magics im Python-Kernel die richtige Wahl.

## Installation

Im Repository-Stamm mit Python ab 3.10 in der Jupyter-Umgebung ausführen.
Das Paket benötigt ipykernel 7 und installiert beide Kernelspecs im selben Präfix.

```sh
python -m pip install . ./jupyter
```

Mit `jupyter kernelspec list` prüfen, dass `fjnice` und `fjson` sichtbar sind.
JupyterLab anschließend neu öffnen. Bei getrennten Server- und Kernel-Umgebungen
müssen die Kernelspecs für den Server auffindbar sein und ihr erster argv-Eintrag
auf das Python der Kernel-Umgebung zeigen.

## Eigenständige Notebooks

Im Launcher **FJ@nice** oder **FJSON** auswählen. Jede Zelle enthält einen Ausdruck.
Definitionen gelten im jeweiligen Kernel bis zum Neustart. Die beiden Sprachen
haben separate Sitzungen. Ein Wechsel des Kernels übersetzt vorhandene Zellen nicht.

| Notebook | Erste Zelle | Nächste Zelle |
| --- | --- | --- |
| [FJ@nice](examples/02-FJnice.ipynb) | `square := x -> x × x` | `square(7)` |
| [FJSON](examples/03-FJSON.ipynb) | `{"@square":["@function",["@x"],["@times","@x","@x"]]}` | `["@square",7]` |

Beide Aufrufe liefern 49. Die verlinkten Notebooks berechnen jeweils die Summe
der Quadrate von 0 bis 9 und liefern 285.

- Tab ergänzt Namen aus der Registry und eigene Definitionen. FJSON verwendet
  `@ma` im JSON-String, FJ@nice verwendet `ma`.
- In FJ@nice ergänzen `\times`, `\div`, `\in`, `\equiv`, `\ne`, `\land` und `\lor`
  die Operatoren ×, ÷, ∈, ≡, ≠, ∧ und ∨ über die Kernel-Vervollständigung.
  Vor der Ausführung die vorgeschlagene Ersetzung übernehmen.
- Shift+Tab fragt die Hilfe für einen Namen ab. Für eigene Funktionen
  zeigt der Kernel die Parameter an.
- Die History hält bis zu 1000 Eingaben im Arbeitsspeicher. Ergebnisse
  erscheinen als Text, Listen und Objekte zusätzlich als JSON.

## Python-Notebook mit Magics

Für das [Beispiel mit Quadratzahlen](examples/01-Quadratzahlen.ipynb) zusätzlich
NumPy installieren. Nach einem Upgrade den Kernel neu starten. Jede der folgenden
Zellen einzeln ausführen.

```python
%load_ext fjson_jupyter
x = [1, 2, 3, 4]
```

```text
%%fjnice
square := t -> t*t
```

```text
%%fjson
["@square", 7]
```

```text
%%fjnice -i x -o y --time
map(square, x)
```

```python
assert y == [1, 4, 9, 16]
```

## Befehle

| Aufruf | Wirkung |
| --- | --- |
| `%fjnice 2+3` oder `%fjson ["@plus",2,3]` | Einen Ausdruck auswerten |
| `%%fjnice` oder `%%fjson` | Einen Ausdruck über mehrere Zeilen auswerten |
| `%%fjcompile` | FJ@nice als FJSON-Syntaxbaum anzeigen, ohne Ausführung |
| `%fjvars` | Namen und Laufzeittypen der eigenen Bindungen anzeigen |
| `%fjhelp map` | Funktionsbeschreibung und Beispiel abrufen |
| `%fjimport x y` | Python-Daten unter denselben Namen übernehmen |
| `%fjexport x` | FJSON-Bindung als gleichnamige Python-Variable speichern |
| `%fjreset` | FJSON-Sitzung zurücksetzen, Python-Variablen behalten |

Beide Ausführungszellen akzeptieren wiederholtes `-i NAME`, einmal `-o NAME`
und `--time` für Übersetzung und Auswertung einschließlich Schrittzahl.
Importe bleiben bis zum Reset oder Überschreiben erhalten. Ein Export ersetzt
die Python-Variable bei erfolgreicher Konvertierung. Ohne `-o` gibt IPython
das Ergebnis direkt aus. Für eine nicht leere Liste verwende `fold1(plus, y)`.
`sum(1, 2, 3)` erwartet einzelne Zahlen.

## Grenzen

Die Datenbrücke kopiert JSON-Daten mit String-Schlüsseln. Tupel und einfache
NumPy-Arrays werden in Listen bzw. Skalare umgewandelt. Datentyp und Form
leerer Dimensionen gehen dabei gegebenenfalls verloren. Große Arrays können
viel Speicher benötigen. Funktionen, beliebige Python-Objekte, NaN und
Unendlich sind für die Brücke ausgeschlossen. Importierte Daten werden
mit `@quote` vor Auswertung geschützt. Namen von eingebauten Funktionen
sind für Importe gesperrt.

Der Interpreter startet ohne Host-Adapter. Der Python-Kernel hat weiterhin
seine normalen Rechte. Nur vertrauenswürdige Notebooks ausführen.

## Tests

Im Repository-Stamm ausführen. Der Notebook-Test startet einen Python-Kernel.

```sh
python -m pip install . './jupyter[test]'
python -m unittest discover -s jupyter/tests -v
```

Wenn lokale Sockets gesperrt sind, führt `FJSON_INPROCESS_TEST=1` die Zellen
des Python-Beispiels direkt in IPython aus. Die Tests der beiden neuen Kernel
verwenden dann ausschließlich ZeroMQ im selben Prozess. Der separate
Prozessstart mit nbclient entfällt.
