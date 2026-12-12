# Q. WASM- und Tensor-Funktionsreferenz

[← Inhaltsverzeichnis](../README.md)

Die folgenden Bindungen werden beim Build direkt aus der tatsächlichen tensorBindings-Tabelle in web/app.mjs gelesen. Sie sind Studio-Host-Funktionen, keine Erweiterung des portablen Core 0.3. Arity und Beschreibung stammen aus der Registrierung; die ausführliche Semantik, Shapes, Dtypes und Ressourcenlimits stehen in der [Compiler-Dokumentation](../../compiler/wasm/README.md).

## Speicher und Lebensdauer

tensor erzeugt einen persistenten Tensorhandle, json kopiert Werte zurück, shape und tensorinfo liefern Metadaten. reshape kann Speicher teilen; free gibt einen Handle frei. Reset session verwirft die Arena. Ein Handle ist kein serialisierbarer JSON-Wert. Nicht jede WASM-Bindung führt einen kompilierten Kernel aus; manche verwenden JavaScript über WASM-Memory.

## Beispiel: Matrixprodukt und explizite Freigabe

```text
let({
  a:=tensor@wasm([[1,2],[3,4]]),
  b:=tensor@wasm([[5,6],[7,8]]),
  c:=matmul@wasm(a,b),
  result:=json@wasm(c)
},do
  free@wasm(c),
  free@wasm(b),
  free@wasm(a),
  result
end)
```

Erwartet: [[19,22],[43,50]]. Nach Fehlern gegebenenfalls Reset session ausführen. Die success-path-Freigaben sind keine transaktionale Ausnahmebehandlung.

## Broadcasting und Normalisierung

```text
json@wasm(add@wasm(
  tensor@wasm([[1,2,3],[4,5,6]]),
  tensor@wasm([10,20,30])))
```

Erwartet: [[11,22,33],[14,25,36]]. Dieses Kurzbeispiel lässt temporäre Handles in der Sitzung zurück; danach Reset session. Softmax und Normalisierungen arbeiten entlang der letzten Achse. Bei RMSNorm ist epsilon positiv; ein gelernter Scale wird separat multipliziert.

## Gemischte Präzision

F32-Aktivierungen können mit F32, BF16, F16 oder lokal quantisierten Q4/Q8-Gewichten multipliziert werden. Je nach Dtype und Kernel kommt ein kompilierter SIMD-/Skalarpfad oder Referenzpfad zum Einsatz. Quantisierung benötigt pro Ausgabespalte Skalen. Q4/Q8 sind nicht automatisch mit fremden Checkpoint-Formaten kompatibel. tensorinfo zeigt den zugeordneten Speicher einschließlich Alignment.

Die folgenden generierten Einträge geben Namen, Arity und Host-Beschreibung an. Die Beispiele in [Teil XI](../11-scientific-computing/README.md) und die Compiler-Regressionstests bilden die ausführbare Ergänzung.
