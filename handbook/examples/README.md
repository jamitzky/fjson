# Ausführbare Beispiele

`portable.json` enthält die gemeinsamen Fixtures (ID, Kapitel, FJ@nice, FJSON-AST, Ergebnis oder Fehlertyp). `node handbook/test-examples.mjs` prüft die Kapitelblöcke und JS-Laufzeit. `python -m unittest discover -s tests -p 'test_handbook_examples.py'` prüft dieselben Beispiele in Python. Beide laufen in der Pages-CI. Host-spezifische Beispiele sind noch nicht erfasst.

Für portable J-Beispiele enthält ein Fixture zusätzlich `modules: ["j"]`. Beide Runner laden dann den geprüften lokalen JSONL-Modultext in eine frische Interpreter-Sitzung, bevor sie die beiden Schreibweisen ausführen. Kein Netzwerkzugriff erforderlich.

Weitere Modulbeispiele verwenden `modules` für explizite Imports der Standardmodule und optional `moduleSources` als Abbildung eigener Modulnamen auf JSONL-Quelltexte. Der JS-Runner prüft auch die abgedruckten JSONL-Blöcke gegen diese Fixtures. Der Host stellt nur lokale bzw. eingebettete Quellen bereit; kein automatischer Datei- oder Netzwerkimport.

## Studio DOM

`dom.json` enthält Studio-spezifische FJ@nice-Beispiele. `node handbook/test-dom.mjs` prüft die abgedruckten Programme, Ergebniswerte und erwarteten Fehler mit dem echten DOM-Adapter und dem JS-Interpreter. Ereignisse werden als JSON simuliert; der Paint-Hook ist absichtlich leer. Browser-Rendering und reale Events bleiben Gegenstand der bestehenden IDE- und Chromium-Regressionstests. Diese Beispiele sind nicht als portable Python-Programme gekennzeichnet.

## Scientific Computing

`compute.json` enthält Hybrid-, direkte Compiler- und Tensorbeispiele. `node handbook/test-compute.mjs` prüft Quelltext und Erwartungen, Backendwahl, ausgewählte Fusion/SIMD-Eigenschaften, Referenzwerte und Arena-Cleanup. Die Tensor-Tests verwenden echte CPU-Arena-Operationen, aber keinen Browser, keine GPU und keine heruntergeladenen Modellgewichte. Die Referenztests des Compilers prüfen zusätzlich komplexere Decoder und Ressourcenfälle.

## Security

`security.json` enthält Python-Host-Policy-Fixtures. `python -m unittest discover -s tests -p 'test_handbook_security.py'` prüft die abgedruckten Programme, Effektmengen, Grants, erwarteten Ergebnisse oder Fehler und das Adapteraufrufprotokoll. Kein tatsächlicher Datei-, Prozess- oder Netzwerkzugriff.

## Internals

`node handbook/test-internals.mjs` prüft die portablen Beispiele aus Teil XV zusätzlich auf FJ@nice-Roundtrip, Formatierung und Erhaltung der Objektschlüsselreihenfolge. Die abgedruckten Python-/JS-Host-Wrapper sind Einbettungsanleitungen; ihre ASTs werden durch die portablen Tests ausgeführt.
