# R. Transformer, LLM-Inference und LLM-Inspector

[← Inhaltsverzeichnis](../README.md)

## Lokale Modelle

Im LLM-Tab werden config.json, tokenizer.json und model.safetensors lokal bereitgestellt. Die aktuelle Implementierung unterstützt die validierte SmolLM2-135M-Architektur (Base und experimentell Instruct). Die Architektur besitzt 30 Schichten, hidden size 576, neun Query-Heads und drei KV-Heads. Ein allgemeiner Loader beliebiger LLM-Architekturen ist damit nicht gegeben.

Config enthält Modell- und Backend-Auswahl; Parameters enthält Sampling-Parameter; die Generate-Konsole verwaltet lokale Gesprächshistorie. Instruct verwendet ChatML mit passenden Sondertokens. Base bleibt Text-Completion. Alte vollständige Gesprächsrunden können bei Überschreiten des Kontextbudgets entfallen. Kein automatischer Upload oder Serveraufruf.

## Decoder und Modellgleichungen

Der CPU-Decoder ist in [llama-decoder.fjnice](../../compiler/wasm/llama-decoder.fjnice) formuliert. Ein Token wird eingebettet, durch die pre-norm Transformer-Blöcke verarbeitet und schließlich über den geteilten Embedding-Head in Logits projiziert. Der GPU-Decoder ist dagegen derzeit Host-orchestriert.

- RMSNorm: x / sqrt(mean(x²)+epsilon), danach gelernte Skalierung.
- RoPE: positionsabhängige Rotation gepaarter Q- und K-Komponenten.
- GQA: mehrere Query-Heads teilen KV-Heads.
- SwiGLU: SiLU(gate) mal up, gefolgt von Down-Projektion.
- KV-Cache: bereits berechnete Schlüssel und Werte werden pro Schicht gespeichert.
- Tied logits: gemeinsamer Embedding- und Output-Head, keine zweite Gewichtskopie.

## Kleines reproduzierbares Attention-Beispiel

```text
let({
  q:=tensor@wasm([[1,0]]),
  k:=tensor@wasm([[1,0]]),
  v:=tensor@wasm([[10,20]]),
  y:=causalattention@wasm(q,k,v),
  result:=json@wasm(y)
},do free@wasm(y),free@wasm(q),free@wasm(k),free@wasm(v),result end)
```

Erwartet: [[10,20]]. Bei genau einem Schlüssel ist sein Softmax-Gewicht eins. Der zugrunde liegende Rechentest findet sich in Kapitel 109.

## Sampling und Inspector

Für T>0 sind die Wahrscheinlichkeiten proportional zu exp(logit/T). Temperatur null bedeutet greedy, nicht Division durch null. Top-k beschränkt die Kandidatenzahl; Top-p beschränkt die kumulierte Wahrscheinlichkeitsmasse nach Top-k. Die Verteilung wird nach Filterung renormalisiert.

Shannon-Entropie H=-sum(p log2 p), effektive Zustandszahl 2^H und Surprisal -log2(p) beschreiben unterschiedliche Aspekte der Verteilung. Rohmodell- und Sampling-Entropie können sich unterscheiden. Der Inspector verwendet tatsächliche Logits; die Wahrscheinlichkeiten sind keine Wahrheitsschätzung für die erzeugte Aussage.

Das Transformer-Mikroskop und die sparse Logit Lens sind derzeit CPU-Diagnostik. Die Lens projiziert Zwischenzustände durch die finale Norm und den tatsächlichen LM-Head; sie ist keine Erklärung der kausalen Entscheidungsfindung. Die zusätzlichen Projektionen kosten Rechenzeit.

## Reproduzierbare Benchmarks

Der lokale Benchmark trennt Prefill, TTFT und Decode. Er verwendet feste Ausgabelänge, Warm-up und getrennte Wiederholungen; Software-GPU-Adapter müssen von Hardwaremessungen unterschieden werden. Ein Vergleich benötigt dieselben Modellgewichte, Quantisierung, Prompts und Settings. Die unabhängige Checkpoint-Verifikation ist in der [Compiler-Dokumentation](../../compiler/wasm/README.md) beschrieben.

Die generierte Liste unten enthält die model-, attention- und cachebezogenen manuellen Studio-Bindungen. Der dedizierte LLM-Tab besitzt zusätzliche interne Host-Funktionen, die keine öffentliche FJSON-API sind.
