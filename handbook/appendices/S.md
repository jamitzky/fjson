# S. WebGPU und Hardware-Backends

[← Inhaltsverzeichnis](../README.md)

## Backend-Auswahl

Die aktuelle Studio-Implementierung bietet CPU/WASM, experimentelles WebGPU und Auto im LLM-Tab. Auto schließt erkannte Softwareadapter aus und verwendet einen kurzen gewärmten Vergleich; GPU wird nur bei mindestens zehn Prozent Vorsprung gewählt. Das ist eine Heuristik, keine Garantie für lange Kontexte oder alle Geräte.

GPU-Gewichte und Caches verbleiben in einer dedizierten Arena. Der GPU-Decoder orchestriert die Operationen im Host, liest die finalen Logits zurück und arbeitet asynchron. Die CPU-Decoderarchitektur bleibt in FJ@nice. Transformer-Mikroskop und Logit Lens benötigen derzeit CPU. Die automatische Auswahl betrifft den LLM-Tab, nicht eine beliebige Übersetzung sämtlicher FJSON-Programme nach WGSL.

## Kleines GPU-Matrixexperiment

Zunächst Misc > Initialize WebGPU arena ausführen. WebGPU erfordert einen geeigneten Browser und sicheren Kontext (HTTPS oder localhost).

```text
a := cast@wasm(tensor@wasm([[1,2,3]]),"F32")
b := cast@wasm(tensor@wasm([[1,2],[3,4],[5,6]]),"F32")
x := gpuupload@wasm(a)
w := gpuupload@wasm(b)
result := gpumatmul@wasm(x,w)
gpuinfo@wasm(result)
```

Für den Readback einen JSON-data-Tab mit {"binding":"result"} verwenden und Misc > Read GPU tensor (JSON request) auswählen. Erwartet: [[22,28]]. Danach die GPU-Handles mit gpufree und die CPU-Handles mit free freigeben oder die Sitzung zurücksetzen. Das Beispiel ist eine Hardware-Anleitung; es wird nicht in der normalen Handbook-CI auf einer physischen GPU ausgeführt.

## GPU-Transformer

Neben Matrixprodukten stehen GPU-Embedding, tied logits, RMSNorm, SwiGLU, residual add, row multiply, RoPE und single-token kausale GQA mit persistentem KV-Cache bereit. GPU-KV-Operationen verwenden token-major projizierte Daten. Die GPU-Attention ist kein allgemeiner batched Prefill-Kernel.

Parallel GEMV ist ein experimenteller Projektionskernel mit auswählbaren Reduktionslanes; die Summationsreihenfolge kann sich gegenüber dem Referenzkernel ändern. Ein theoretischer Durchsatzvorteil ist kein gemessener Speedup.

## Validierung und Grenzen

Die WebGPU-Compute- und Transformer-Selbsttests prüfen numerische Ergebnisse auf dem tatsächlich gewählten Adapter gegen CPU-Referenzen. Mock-Tests prüfen lediglich API- und Ressourcenprotokoll. Treiber, Softwareadapter, Rundung, Pufferlimits, Queue-Synchronisation und Gerätestabilität müssen berücksichtigt werden. Ein GPU-Kernel stellt nicht automatisch die gleiche Zwischenwertprüfung wie der CPU-Kernel bereit.

Vergleiche auf der Zielhardware sollten Modellrevision, Quantisierung, Kernelvariante, Browser, Adapter, Prefill, TTFT und Decode dokumentieren. Eine allgemeine native HPC-Kompilierung bleibt ein separates Entwicklungsziel.

[Compiler- und WebGPU-Dokumentation](../../compiler/wasm/README.md) · [Kapitel 109](../11-scientific-computing/109.md).
