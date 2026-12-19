# FJSON Studio – HPC, Erweiterungen und Foreign Libraries

Stand 19. Dezember 2026  
Status: Umsetzung begonnen; M0 teilweise erfasst, M1a Manifestprüfung als isolierter Entwurf  
Repository: https://github.com/jamitzky/fjson

## 1. Ziel und Entscheidungen

Studio erhält eine kleine, weiterhin vollständig offline nutzbare Basis. Ein kuratierter Katalog liefert zusätzliche Anwendungen und Bibliotheken bei Bedarf. Eigene Projekte bleiben lokal. HPC-Benchmarks werden als Studio-Apps mit getrennten Rechenkernen und Messprotokoll entwickelt.

Annahme: Mit „HPGL“ ist HPL (High Performance LINPACK) gemeint. Falls HPGL als Grafikformat gemeint war, ist dessen Import ein eigener Arbeitspunkt.

- FJSON Core bleibt 0.3. Neue Funktionen werden als Bibliotheken oder Host-Adapter ergänzt. Studio hat eine eigene Version.
- Der bestehende Offline-Vertrag bleibt bis zu einer ausdrücklich dokumentierten Entscheidung erhalten. Der optionale Online-Modus aktiviert Netzwerkzugriffe erst nach Zustimmung.
- Zuerst Single Node im Browser und reproduzierbare Referenztests. Native Ausführung und weitere Architekturen folgen über einen separaten Host-Adapter.
- HPL- und HPCG-inspirierte Browsermessungen heißen ausdrücklich „HPL-inspiriert“ bzw. „HPCG-inspiriert“. Offizielle Vergleichbarkeit erfordert die jeweiligen Referenzregeln und geeignete Implementierungen.

## 2. Ausgangslage

Im Repository sind bereits ein modularer Standalone-Build (web/build-standalone.mjs), App-Worker, eine App-Ansicht mit begrenzten UI-Komponenten, Sprachfrontends sowie Host-Sicherheitsregeln vorhanden. Die ursprüngliche Distribution band auch größere Module ein, darunter SQLite. web/DESIGN-MANIFEST.md fordert eine einzelne, ohne Netzwerk lauffähige HTML-Datei. PLAN.md und ide_programming_handbook.md sind bei der Umsetzung abzugleichen.

Vor dem Umbau aktuelle main-Version, offene PRs, tatsächliche Modulgrößen und CI prüfen. Die hier genannten Pfade für neue Komponenten sind Vorschläge.

## 3. Zielarchitektur

### Basis

Editor, Workspace, Interpreter, bestehende Kernfunktionen, Results/Info/HTML, sichere einfache Plots, lokale Dateiverwaltung, Erweiterungsmanager und minimaler App-Runner bleiben enthalten. Die Basis startet ohne Netzwerk. Große Bibliotheken und Beispiel-Apps werden aus dem Standardbuild entfernt, sobald ein lokaler Ersatzpfad und Tests vorhanden sind.

### Erweiterungen

Drei getrennte Kategorien:

| Kategorie | Zweck | Beispiel |
| --- | --- | --- |
| App | Oberfläche und Programmdefinition | HPL/HPCG-Dashboard, Diffusion |
| Bibliothek | FJSON-Funktionen und geprüfte Host-Bindings | random, plotting, Tensor |
| Runtime | Große Ausführungsumgebung | Pyodide, webR, optionaler nativer Host |

Ein Manifest beschreibt ID, Typ, Version, kompatible Studio-/Core-Versionen, Einstiegspunkt, Abhängigkeiten, Dateigrößen, Hashes, Lizenz und benötigte Rechte. Katalog und Pakete erhalten versionierte, unveränderliche URLs. Nur freigegebene Quellen sind standardmäßig sichtbar. Ein Manifest allein erteilt keine Rechte.

Der Katalog kann unter jamitzky.github.io/fjson/ oder einem separaten Repository veröffentlicht werden. CI erstellt versionierte Artefakte und Prüfsummen aus einem nachvollziehbaren Commit. Eine lokale Kopie kann als ZIP importiert werden. Für file:// gelten die Browserbeschränkungen für Module und Fetch. Lokale Pakete deshalb über Dateiauswahl einlesen und einen dafür getesteten Loader verwenden. Ein optionaler localhost-Server bleibt möglich.

### Speicher

- Vorhandenes OPFS für Benutzerdateien und Änderungen beibehalten, bei Bedarf IndexedDB für Paketmetadaten ergänzen. Explizites Öffnen und Speichern unterstützen. Speicherquoten, Löschung durch Browser und Export/Backup berücksichtigen.
- Heruntergeladene offizielle Pakete getrennt von Benutzerdateien cachen. Version, Herkunft und Hash anzeigen. Cache kann gelöscht und bei Bedarf neu geladen werden.
- Katalog-Apps schreibgeschützt öffnen. „Als eigene Kopie speichern“ erzeugt eine lokale Datei mit Herkunftsangabe. Updates überschreiben keine Benutzeränderungen.
- Offline-Modus zeigt verfügbare und fehlende Pakete. Ein exportierbares Offline-Paket enthält Manifest und Abhängigkeiten, soweit Lizenzen es erlauben.

## 4. Herkunft, Rechte und Netzwerk

Ein sichtbares Kennzeichen „Internet geladen“ markiert Pakete mit Online-Herkunft. Separat zeigen, ob ein Paket gerade Netzwerkzugriff besitzt. Ein bereits lokal zwischengespeichertes Paket kann weiterhin Online-Herkunft haben und ohne Netzwerk ausführbar sein.

Vor dem ersten Download Quelle, Version, Größe und Abhängigkeiten anzeigen. Integrität gegen ein vertrauenswürdig bezogenes Manifest prüfen. Eine Prüfsumme allein bestätigt keine Herausgeberschaft. Für veröffentlichte Pakete signierte Manifeste oder einen fest eingebauten vertrauenswürdigen Index vorsehen. Keine stillen Updates und keine automatische Ausführung fremder Skripte.

Pure FJSON-Module bevorzugen. JavaScript, Python und R können beliebigen Code ausführen. Für fremden Code getrennte isolierte Laufzeit mit engen Nachrichtenformaten und Ressourcenlimits vorsehen. Ein Web Worker allein ist keine Sicherheitsgrenze. Netzwerk, Speicher und DOM-Zugriff soweit möglich durch Origin-/Sandbox- und CSP-Grenzen einschränken und die tatsächliche Wirkung testen. Wo eine zuverlässige Isolation fehlt, nur vertrauenswürdige Pakete nach ausdrücklicher Freigabe ausführen.

Bestehende Host-Rechte aus SECURITY.md beibehalten. Rechte gelten pro Operation und Ziel. Jede Ausführung prüft sie erneut. Netzwerk für Download und Netzwerk aus einer Runtime sind getrennte Berechtigungen. Keine direkten Dateisystem-, Prozess- oder Netzwerkrechte aus FJSON ableiten. Keine Geheimnisse an fremde Runtimes übergeben. Ablehnung darf über @try nicht umgangen werden.

## 5. HPC-Benchmarks

### HPL-inspiriert

Dichte FP64-Matrix, reproduzierbarer Generator, LU mit partieller Pivotisierung und Lösung eines linearen Systems. Residuum anhand einer dokumentierten normierten Prüfung verifizieren. Matrixgröße N, Blockgröße, Workerzahl und Wiederholungen konfigurierbar machen. GFLOP/s aus dokumentierter Operationszahl und gemessener Rechenzeit bestimmen. Initialisierung und Transfer separat berichten.

### HPCG-inspiriert

Dünnbesetztes 3D-Problem mit dokumentiertem Stencil, CSR oder geeignetem Format, Sparse Matrix-Vector Multiply, Vektoroperationen, Reduktionen und vorkonditioniertem CG. Für größere Nähe zu HPCG Mehrgitter und symmetrischen Gauss-Seidel-Vorkonditionierer ergänzen. Residuum, Iterationszahl, Durchsatz und Laufzeit ausgeben. Bei abweichendem Algorithmus die Abweichung im Ergebnis nennen.

### Parallelität und Messqualität

- Worker-Pool und SharedArrayBuffer als optionale Variante mit crossOriginIsolated-Prüfung. Bei fehlender Isolation auf transferierbare Puffer oder einen einzelnen Worker zurückfallen und dies anzeigen.
- navigator.hardwareConcurrency ist ein Hinweis. Workerzahlen 1, 2, 4 usw. bis zu einer konfigurierbaren Obergrenze messen. Die schnellste stabile Konfiguration vorschlagen. Browser und Gerät können Grenzen setzen.
- Hauptthread bleibt für UI frei. Fortschritt, Abbruch, Speicherbudget, Timeout und Freigabe von Workern vorsehen.
- JS als Referenz, WASM/SIMD und WASM-Threads als nächste Backends. Native OpenMP/BLAS/MPI über einen separat installierten lokalen Host anbinden. WebGPU ist ein eigenes Experiment mit expliziter Präzision und Fehlergrenzen. Verfügbarkeit von FP64 nicht voraussetzen.
- Warm-up und mehrere Messläufe, Median und Streuung erfassen. Browser, Backend, Präzision, Problemgröße, Workerzahl, Seeds und Versionsstände exportieren. Keine Rankings aus ungeprüften Läufen.
- Für echte HPL/HPCG-Läufe Referenzprogramme separat installieren und deren Eingaben, Validierung und Ausgaben erfassen. Browsermessungen sind keine TOP500-Einreichung.

## 6. Editoren und Foreign Libraries

Editor-Sprachen um JavaScript (.js/.mjs), Python (.py) und R (.R) ergänzen. Öffnen und Bearbeiten funktioniert ohne Runtime-Download. Ausführen aktiviert bei Bedarf die passende Runtime. Bestehende FJSON-, FJNice-, FJScript- und fjR-Workflows erhalten. Dateityp, Syntaxhervorhebung, Formatierung soweit verfügbar und Fehlermeldungen mit Zeilenangaben integrieren.

Pyodide und webR jeweils über einen Runtime-Adapter initialisieren, Version und Paketbestand erfassen und bei Bedarf laden. Paketinstallation nur mit gesonderter Zustimmung. Nicht jedes native Python- oder R-Paket ist im Browser verfügbar. webR kann je nach Hosting auf einen anderen Kommunikationskanal zurückfallen. GitHub Pages erlaubt nicht beliebige HTTP-Header. Den tatsächlich verfügbaren Modus anzeigen.

Foreign-Aufrufe nutzen eine explizite Schnittstelle für benannte Funktionen, typisierte Argumente und Ergebnisse. Zuerst JSON-kompatible Werte und begrenzte numerische Arrays unterstützen. Große Arrays über definierte Pufferübertragung optimieren. NA, NaN, Infinity, komplexe Zahlen, Faktoren und Dimensionsreihenfolge benötigen explizite Regeln oder klare Fehler. Keine stillen Konvertierungen.

Der bestehende Interpreter ist synchron. Als erste Stufe führt der Host Foreign-Aufträge außerhalb einer synchronen Auswertung aus und übergibt das Ergebnis als Daten. Eine spätere asynchrone Ausführungskoordination muss separat spezifiziert und gegen Reihenfolge, Fehler und Abbruch getestet werden. Keine neuen Core-Sonderformen. Keine heimliche Auswertung von beliebigem Quelltext über eval.

Beispiel für die geplante Nutzung, noch keine vorhandene API

```json
{"runtime":"python","function":"numpy.mean","args":[[1,2,3]]}
```

Der Host prüft die freigegebene Funktion und liefert ein serialisierbares Ergebnis zurück. Später kann ein qualifizierter FJSON-Bibliotheksaufruf auf diese Schnittstelle abgebildet werden, sofern die Ausführungssemantik geklärt ist.

## 7. Random-Bibliothek

Zuerst bestehende Python-/JS-Registries auf Überschneidungen prüfen. Eine deterministische, dokumentierte PRNG-Variante mit explizitem Zustand definieren, etwa PCG32 mit exakt spezifizierter Integerarithmetik. Gleiche Seeds und Zustände müssen auf allen Backends dieselbe Folge erzeugen.

- seed, next, uniform, randint und normal als Bibliotheksfunktionen entwerfen. Zustand als Eingabe und Ausgabe zurückgeben, damit reine Programme reproduzierbar bleiben.
- Grenzen, Verteilungsalgorithmus, Rundung und Behandlung von Extremwerten festlegen. randint ohne Modulo-Bias implementieren.
- Gemeinsame Testvektoren für Python, JS, WASM und spätere Backends. Statistische Plausibilität getrennt von exakter Sequenz prüfen.
- Nicht für kryptografische Zwecke verwenden. Eine mögliche sichere Zufallsquelle bleibt ein gesonderter Host-Dienst mit eigener Kennzeichnung.

## 8. Umsetzung in Meilensteinen

| ID | Arbeit | Abnahme |
| --- | --- | --- |
| M0 | Bestand und Größen messen, Abhängigkeiten und offline genutzte Apps inventarisieren, API-Entwürfe dokumentieren | Baseline mit Buildgröße, Startzeit, Tests und Liste der zwingenden Offline-Funktionen |
| M1 | Paketmanifest, Registry, lokaler Paketloader, Herkunftsanzeige und getrennte Speicherung | Installieren, Laden, Entfernen, beschädigtes Paket und Versionskonflikt getestet |
| M2 | Kuratierter Online-Katalog und optionaler Downloader mit Integritätsprüfung | Keine Anfrage vor Zustimmung; Cache, Offline-Export und fehlende Abhängigkeiten getestet |
| M3 | Standalone in Basis und Vollversion aufteilen, vorhandene Apps schrittweise auslagern | Beide Builds reproduzierbar, Basis ohne Netzwerk in Chromium geprüft, alte Projekte öffnen |
| M4 | JS/Python/R-Editoren und Runtime-Adapter zunächst für JS und Pyodide | Editieren ohne Download, Ausführen nach Freigabe, Fehler und Abbruch geprüft |
| M5 | webR und Foreign-Datenprotokoll, zuerst Host-Aufträge und Ergebnisübergabe | Typkonvertierung, Rechte, nicht verfügbare Pakete und Hosting-Fallback getestet |
| M6 | Random-Bibliothek und gemeinsame Testvektoren | Python/JS-Parität und Randfälle nachgewiesen |
| M7 | HPL-inspirierte App mit Referenzkern und Worker-Pool | Numerische Prüfung, Thread-Sweep, Messbericht und Abbruch funktionieren |
| M8 | HPCG-inspirierte App, gemeinsame Benchmark-Infrastruktur | Residuum, Vergleichsläufe, Speichergrenzen und exportierbare Ergebnisse getestet |
| M9 | WASM/SIMD/Threads und optionaler nativer Adapter; weitere Architekturen nach Messung | Backend-Parität innerhalb dokumentierter Toleranzen, native Referenzläufe separat gekennzeichnet |

M6 kann nach M0 parallel zu M1 entwickelt werden. M7/M8 können mit lokalen App-Paketen beginnen, sobald der App-Vertrag stabil ist. M4/M5 benötigen vor der Ausführung die Sicherheitsprüfung aus M1. Kleine PRs bevorzugen und bestehende Refactoring-Arbeit berücksichtigen.

## 9. Vorgeschlagene Struktur

```text
studio/extensions/       manifest, registry, loader, cache
studio/foreign/          protocol, policy, runtime adapters
studio/benchmarks/       timing, validation, report, worker pool
packages/apps/           hpl, hpcg, bestehende Apps
packages/libraries/      random, plotting, weitere FJSON-Bibliotheken
packages/runtimes/       Manifeste und Adapter für Pyodide/webR
```

Große Fremd-Runtime-Binärdateien nur bei geklärter Lizenz und passendem Hosting verteilen. Kleine Loader können auf fest gepinnte, vertrauenswürdige Quellen verweisen. Die vorgeschlagenen Verzeichnisse vor Umsetzung mit vorhandenen Modulen abgleichen.

## 10. Tests und Veröffentlichung

- Bestehende Python-/JS-Konformität, App- und Browser-Smoke-Tests sowie Offline-Chromium-Parität erhalten.
- Offline-Basis, Online-Vollversion, file:// und HTTPS getrennt prüfen. Netzwerkprotokoll im Offline-Test auf unerwartete Anfragen prüfen.
- Manipulierte Pakete, Rechteentzug, unzulässige URLs, Speichergrenzen, Endlosschleifen, Abbruch und Wiederanlauf testen.
- Benchmark-Referenzfälle mit kleinen analytisch prüfbaren Systemen und unabhängigen Referenzresultaten absichern. Laufzeitvergleiche nur bei gleichen Parametern und Präzision.
- Help → About, Release Notes und Links prüfen. web/index.html als Quelle pflegen und Standalone über den Build erzeugen. Studio-Version unabhängig von Core 0.3 halten.
- PLAN.md und ide_programming_handbook.md bei Änderungen an Modulen, Datenfluss und Sicherheit aktualisieren. Merge erst nach erfolgreicher CI und ausdrücklicher Freigabe.

## 11. Erste Umsetzung

M0 starten und zunächst Größen, Abhängigkeiten und Offline-Vertrag erfassen. Danach M1 mit einem kleinen lokalen Beispielpaket und einem Fehlerfall testen. Erst anschließend die erste große App aus dem Standardbuild herauslösen. So bleibt Studio während der Migration nutzbar.

## Quellen

- HPL: https://www.netlib.org/benchmark/hpl/
- HPCG: https://www.hpcg-benchmark.org/
- Pyodide: https://pyodide.org/en/stable/usage/index.html
- webR: https://docs.r-wasm.org/webr/latest/downloading.html
- webR und Hosting: https://docs.r-wasm.org/webr/latest/serving.html

## Fortschritt M0 / M1a (2026-12-19)

- Ausgangspunkt: `37aa18101dbcd5471dda9e1b4c783f242122385f`. Siehe [HPC-STUDIO-BASELINE.md](HPC-STUDIO-BASELINE.md).
- Erste lokale Manifestvalidierung und Node-Tests liegen unter `studio/extensions/`. Es gibt noch keinen Paketloader, keine Installation und keine Berechtigungsvergabe.
- M0 bleibt offen bis Startzeit, App-Inventar und vollständige Offline-Tests gemessen sind. M1 ist teilweise umgesetzt.


## M1b – Lokaler App-Paketimport (2026-12-19)

- App Manager prüft und importiert lokale .fjpkg-Dateien nach Quelltextprüfung und Bestätigung. Version 1 unterstützt genau eine .fjapp ohne Abhängigkeiten oder Rechte.
- Manifest und SHA-256 prüfen den Inhalt. Die Prüfsumme bestätigt keine Herausgeberschaft. Import überschreibt keine vorhandene App-ID.
- Pakete werden mit der App in OPFS gespeichert und beim Laden erneut geprüft. Ohne OPFS bleibt die Installation für die Sitzung verfügbar.
- Beispiel und Erzeugung sind unter examples/packages/ und scripts/make-fjpackage.mjs zu finden. Online-Katalog und allgemeine Library-/Runtime-Pakete bleiben offen.


## M2a – Gepinnter Online-App-Katalog (2026-12-19)

- Der App Manager lädt Index und Pakete nach getrennten Klicks. SHA-256 des Index ist im Studio-Build gepinnt. Paketgröße, Hash und App-Identität werden geprüft.
- Pages veröffentlicht inhaltsadressierte Kataloge und Pakete. Historische Dateien müssen erhalten bleiben, damit ältere Studio-Versionen ihre Kataloge weiter erreichen.
- Die Herkunft wird mit dem Paket gespeichert und beim Laden geprüft. Bei älteren Pins wird die gespeicherte Katalogprüfung gegen den damaligen Hash wiederholt.
- Allgemeine Libraries, Runtime-Pakete und automatische Updates bleiben offen.

## M3a – Mandelbrot Explorer ausgelagert

Mandelbrot liegt als .fjpkg im gepinnten Online-Katalog. Der Menüeintrag öffnet
den App Manager. Dort kann die App nach Katalogdownload geprüft und installiert
werden. Die installierte App läuft anschließend offline. Der Standalone-Build
enthält den Mandelbrot-Quelltext nicht mehr. Weitere Apps folgen schrittweise.

## M3b – Lorenz Explorer ausgelagert

Lorenz liegt als .fjpkg im gepinnten Katalog. Der Menüeintrag öffnet den
App Manager. Der Standalone-Build enthält den App-Quelltext nicht mehr.
Nach der Installation ist die App offline nutzbar.
