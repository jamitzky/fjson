# Ausführbare Beispiele

`portable.json` enthält die gemeinsamen Fixtures (ID, Kapitel, FJ@nice, FJSON-AST, Ergebnis oder Fehlertyp). `node handbook/test-examples.mjs` prüft die Kapitelblöcke und JS-Laufzeit. `python -m unittest discover -s tests -p 'test_handbook_examples.py'` prüft dieselben Beispiele in Python. Beide laufen in der Pages-CI. Host-spezifische Beispiele sind noch nicht erfasst.
