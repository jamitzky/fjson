# FJSON für IPython und Jupyter

Die Erweiterung 0.1 verwendet den Python-Interpreter aus diesem Repository.
FJSON und FJ@nice teilen sich eine Sitzung pro IPython-Shell. Ein Python-Kernel
genügt, auch ohne JupyterLab-Frontend. Ein eigener Kernel ist noch nicht enthalten.

## Installation

Im Repository-Stamm mit Python ab 3.10 in der Umgebung des Notebook-Kernels ausführen.

```sh
python -m pip install . ./jupyter
```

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
direkt in IPython aus. Dabei wird der Jupyter-Transport nicht getestet.
