# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## Online und Download

Nach erfolgreichem Pages-Deployment: [Studio öffnen](https://jamitzky.github.io/fjson/web/) · [Standalone-HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Startseite mit Download](https://jamitzky.github.io/fjson/).

[Design-Manifest](DESIGN-MANIFEST.md): **eine HTML-Datei**, offline, ohne Host-Capabilities für FJ@-Programme. [GitHub Actions](../.github/workflows/studio-pages.yml) regeneriert die HTML-Datei aus dem modularen Quellcode, prüft Interpreter, Module, Beispiele und IDE, testet mit Chromium die isolierte Datei bei deaktiviertem Netz und publiziert ausschließlich erfolgreiche Builds von `main`. Das Artefakt `fjson-studio-offline` enthält die HTML-Datei, Lizenz und passenden Quellcode-ZIP. Unter [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) muss GitHub Actions als Source ausgewählt werden.

## FJSON und fjnice

Mit **＋ FJSON** oder **＋ fjnice** öffnet man einen Code-Tab in der jeweiligen Syntax. Beide benutzen dieselbe Interpreter-Sitzung, die JSON-Daten und die bestehenden Bibliotheken. **FJSON → fjnice** und **fjnice → FJSON** öffnen die Übersetzung in einem neuen Tab, ohne das Original zu verändern. Die Shell hat eine eigene Sprachauswahl. Dateien mit `.fjn` oder `.fjnice` werden als fjnice geladen; Daten bleiben JSON. Die Dokumentation der neuen Syntax steht in [studio/README.md](../studio/README.md).

## Einzeldatei für den Offline-Einsatz

[`fjson-studio.html`](fjson-studio.html) enthält den vollständigen
JavaScript-Interpreter, die IDE und das CSS. Diese eine Datei herunterladen
und lokal im Browser öffnen, zum Beispiel per Doppelklick. Ein Webserver
und eine Internetverbindung sind nicht erforderlich.

Die Arbeitsfläche startet mit **Code links und Daten rechts**. Beide
Editoren bleiben gleichzeitig sichtbar; der senkrechte Trenner zwischen
ihnen ist verschiebbar. Ein Code-Tab wechselt nur den linken Editor, ein
Daten-Tab nur den rechten. Die Toolbar führt immer den sichtbaren Code mit
allen offenen Daten-Tabs aus. Öffnen und Speichern beziehen sich auf den
zuletzt ausgewählten Tab.

Die Arbeitsfläche startet mit den Tabs **Input** und **Daten**.
Im Menü oben erzeugen **＋ FJSON**, **＋ fjnice** und **＋ Daten** weitere Tabs. Der erste
Daten-Tab ist als `@data` verfügbar, weitere als `@data2`, `@data3` usw.
Diese Namen bleiben einem Tab zugeordnet; beim Schließen eines Daten-Tabs
wird seine Bindung entfernt. Die Daten können eingefügt oder aus einer
lokalen JSON-Datei geladen werden. Bei jeder Ausführung werden alle
offenen Daten-Tabs neu gebunden.
Ein Beispiel mit `{ "answer": 41 }` als Daten:

```json
["@plus", ["@get", "@data", "answer"], 1]
```

Das Ergebnis ist `42`. `@get` liest einen Objektschlüssel oder
Arrayindex; `@length` zählt Einträge. Ungültige JSON-Daten stoppen die
Auswertung mit einer Fehlermeldung. Der aktive Editor zeigt Syntaxfarben
für Bezeichner, Strings, Zahlen und JSON-Zeichen.

Für Abfragen über verschachtelte Daten stehen auch `@matcho`, `@membero`
und `@patho` zur Verfügung. Die Beispiele in
[LOGIC_JSON.md](../LOGIC_JSON.md) lassen sich mit einem geladenen
Daten-Tab ausführen; dessen Bindung heißt standardmäßig `@data`.

Das Menü **Beispiele** enthält 73 ursprüngliche FJSON-Lektionen in acht aufklappbaren
Themenbereichen: JSON-Grundlagen, Funktionen, Kontrollfluss, Arithmetik,
Bereiche und Listen, Logik, Graphabfragen sowie J-Komposition. Dazu kommen 59 fjnice-Beispiele. Das getrennte Menü
**Shell-Snippets** fügt elf kurze Ausdrücke in die Shell ein, ohne sie
sofort auszuführen. **Tutorial** führt mit 43 Schritten durch Grundlagen,
Funktionen, Daten, relationale Abfragen, Graphen, Module und J-Funktionskomposition. Jeder Schritt
zeigt eine Erklärung mit Navigation und kann sein Beispiel direkt laden und
ausführen. Die Texte sind auch in der Offline-Datei enthalten.
Die J-Beispiele laden die [J-Bibliothek](../J_MODULE.md) bei der Ausführung
in die gemeinsame Sitzung; nach einem Sitzungsreset geschieht das erneut.
[SHOWCASE.md](../SHOWCASE.md) führt durch die Themen
und erklärt die neuen Rechen- und Listenoperationen. Jedes längere
Beispiel enthält eine `@kommentar`-Deklaration direkt im ausführbaren
fjson-Quelltext. Einfache Listen und Objekte stehen jeweils auf einer
Zeile, während verschachtelte Ausdrücke eingerückt bleiben.

Fred- und Referenzbeispiele laden automatisch ihren Datensatz in den
`@data`-Tab. [fred.json](../examples/fred.json) und
[graph_refs.json](../examples/graph_refs.json) sind auch in der
Offline-HTML-Datei enthalten; dafür ist kein Netzwerk nötig. Vorherige
Änderungen am `@data`-Tab bei Bedarf zuerst speichern.

**Code ausführen** oder `Strg+Enter`/`⌘+Enter` wertet den links sichtbaren
Code mit den rechts sichtbaren Daten aus.
Die **Shell liegt unten links** und hat einen eigenen Ausführen-Knopf
sowie `Strg+Enter`/`⌘+Enter`. **Ergebnisse und Fehler stehen unten rechts**.
Der waagerechte Trenner über dem unteren Bereich verändert seine Höhe;
der senkrechte Trenner zwischen Shell und Ergebnis verändert ihre Breite.
Beide lassen sich ziehen oder mit den jeweiligen Pfeiltasten bedienen.
Die Toolbar öffnet eine lokale JSON- oder fjnice-Datei im aktiven Tab, speichert den
Tab als Datei und setzt die Interpreter-Sitzung zurück. `Strg+S` oder
`⌘+S` speichert ebenfalls den aktiven Tab. Globale Deklarationen bleiben
bis zum Zurücksetzen erhalten. Das Laden und Speichern läuft über die
Browseroberfläche; fjson selbst erhält dadurch keine Datei-Capability.

## Quelldateien und Entwicklung

[`index.html`](index.html), [`app.mjs`](app.mjs),
[`showcase.mjs`](showcase.mjs), [`tutorial.mjs`](tutorial.mjs) und
[`style.css`](style.css) sind die modulare Variante. Sie verwenden
[`../js/fjson.mjs`](../js/fjson.mjs). Nach Änderungen am Interpreter,
an der App oder am CSS wird die Einzeldatei neu erzeugt:

```powershell
node web/build-standalone.mjs
node js/test-pages.mjs
```

Für die modulare Variante und die
[Browser-Testseite](../js/browser-test.html) einen lokalen Server aus
dem Repository-Verzeichnis starten:

```powershell
python -m http.server 8000
```

Anschließend `http://localhost:8000/web/` beziehungsweise
`http://localhost:8000/js/browser-test.html` öffnen. Die Einzeldatei
braucht diesen Server nicht. Alle Auswertungen erfolgen lokal im Browser;
die IDE bietet keine Datei-, Prozess- oder Netzwerk-Capabilities für
fjson-Programme.

## Mobile Ansicht, Formatierung und Hilfe

Unter 800 CSS-Pixeln stehen Code, Daten, Shell und Ergebnis untereinander; die Seite scrollt. **Formatieren** ordnet FJSON-Arrays kompakt mit eingerückten verschachtelten Aufrufen und fjnice-Listen und `do`-Blöcke zeilenweise. **FJSON → fjnice** und **fjnice → FJSON** öffnen einen neuen Tab. Im Beispiele-Menü gibt es zusätzlich 59 fjnice-Beispiele (43 aus dem ursprünglichen Studio und 16 neue), inklusive Beispieldaten. **Doku** und **Handbuch** sind offline verfügbar; `doku()` bzw. `doku("map")` oder `doku("suche", "liste")` sind reine Bibliotheksaufrufe und auch in der Python-Runtime verfügbar.

Die gemeinsame [Function Registry](../fjson/function_registry.json) beschreibt 59 Kernformen und Bibliotheksfunktionen. Neue Beispiele verwenden berechenbare JSON-Objekte, `sum`, `product`, `at`, `fold1`, `textlength`, `divexact` und hygienische wiederholte Pipe-Platzhalter. Der Python-Compiler und die gemeinsamen 44 Konformitätsfälle sind in [studio/README.md](../studio/README.md) dokumentiert. Core 0.3 bleibt unverändert.
