# FJSON für IPython und Jupyter

Version 0.4 enthält die JupyterLab-Erweiterung, zwei eigenständige Jupyter-Kernel und IPython-Magics.
Kernel und Magics nutzen den Python-Interpreter aus diesem Repository. Für gemischte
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

## FJSON-Menü in JupyterLab

Die vorgebaute Erweiterung ist im Wheel enthalten. Für die grafische Oberfläche
JupyterLab 4.6 in derselben Umgebung starten. Node.js wird dafür nicht benötigt.
Bei getrennten Umgebungen das Paket auch beim JupyterLab-Server installieren.
Mit `jupyter labextension list` prüfen, ob `fjson-jupyterlab` aktiviert ist.

- **New FJ@nice File** und **New FJSON File** öffnen neue Dateien im aktuellen
  Verzeichnis. Der Editor erkennt `.fjn`, `.fjnice` und `.fjson`.
- **Format Cell or File** formatiert den gesamten aktiven Quelltext. In
  Python-Notebooks bleibt die Kopfzeile von `%%fjnice`, `%%fjson` oder
  `%%fjcompile` mit allen Optionen erhalten.
- **Convert to Other Language in New File** übersetzt in die jeweils andere
  Sprache. Jupyter legt eine neue Datei an. Das Ergebnis im neuen Tab mit
  Strg+S speichern. Die Quellzelle oder Quelldatei bleibt unverändert.
- **Insert Unicode Operator** setzt einen der sieben Standardoperatoren an der
  Cursorposition in FJ@nice ein.
- **Function Reference** durchsucht den lokal gebündelten Studio-Katalog mit
  Beispielen, Syntax und Operatoren. Er enthält auch optionale Studio-Module.
  Die Verfügbarkeit im Python-Kernel ist davon unabhängig.
- **Handbook** lädt das Online-Handbuch erst beim Öffnen. Wenn der Browser
  die Einbettung blockiert, öffnet der Link darüber das Handbuch separat.

Die Befehle sind auch über die Befehlspalette unter FJSON erreichbar.
Formatierung und Konvertierung verwenden die Studio-Module im Browser.
Dabei wird kein Programm ausgeführt.

## FJSON Inspector

**FJSON → Show FJSON Inspector** öffnet die rechte Seitenleiste. Zum Ausprobieren
[02-FJnice.ipynb](examples/02-FJnice.ipynb) öffnen und die ersten drei Codezellen
ausführen. Unter **Bindings** die Funktion `square` und die Liste `ys` aufklappen.
Die Suche akzeptiert Namen und Typen, etwa `Closure`.

- **Current source** zeigt den FJSON-Syntaxbaum der aktiven Zelle oder Datei.
  Änderungen und Syntaxfehler sind vor der Ausführung sichtbar. Bei Magics wird
  die Kopfzeile übersprungen. Die Vorschau verwendet den Studio-Parser und ist
  auf 200.000 Zeichen begrenzt.
- **Last FJSON evaluation** zeigt die letzte Auswertung der Sitzung mit Ergebnis
  oder Fehler. Die Zeit umfasst Einlesen bzw. Übersetzen und Auswertung.
  Die Schrittzahl stammt vom Interpreter. Ändere zum Vergleich den Ausdruck
  in der letzten Zelle, ohne ihn auszuführen. Nur der Syntaxbaum ändert sich.
- **Bindings** enthält bis zu 64 FJSON-Bindungen. Funktionen zeigen Parameter,
  Standardwerte und Rumpf. Die Vorschau kürzt große Datenstrukturen und lange Texte.
  In Python erscheinen nur FJSON-Bindungen einschließlich expliziter Importe.

Der Inspector fordert bei sichtbarer Seitenleiste nach der Ausführung über
`inspect_request` eine Vorschau an. **Refresh** aktualisiert sie manuell.
Es werden weder Zellen erneut ausgeführt noch zusätzliche Ausgaben im Notebook
gespeichert. In Python zuerst `%load_ext fjson_jupyter` ausführen. `%fjreset`
leert dort die FJSON-Sitzung. Nach einem Upgrade auch den Kernel neu starten.
Die IPython-Integration benötigt IPython ab 8.22.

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

## Frontend entwickeln

Im Verzeichnis `jupyter/lab` mit Node.js 22 oder neuer ausführen.

```sh
npm ci
npm test
npm run build
```

Der Build übernimmt Compiler, Formatter und Referenzkatalog aus dem Repository.
Nach Änderungen daran auch die vorgebauten Dateien in `jupyter/labextension`
aktualisieren und das Wheel neu installieren.
