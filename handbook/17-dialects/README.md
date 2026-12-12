# Teil XVII – Mathematical Dialects and Domain-Specific Languages

- [181. FJ@Tensor – tensor](181.md)
- [182. FJ@Geo – geo](182.md)
- [183. FJ@Quantum – quantum](183.md)
- [184. FJ@Stat – stat](184.md)
- [185. FJ@Category – category](185.md)
- [186. FJ@DSP – dsp](186.md)
- [187. FJ@Flow – flow](187.md)
- [188. FJ@Units – units](188.md)
- [189. FJ@Logic – logic](189.md)
- [190. FJ@Math – math](190.md)
- [191. FJ@Neural – neural](191.md)

## Algebra Registry

Die [Algebra Registry](../../dialects/algebra.json) dokumentiert Signaturen, mathematische Gesetze und Gültigkeitsbereiche jedes definierten Unicode-Operators. Sie ist ausdrücklich **kein** Beweis und aktiviert keine Optimierung. Beispielsweise ist die Matrizenmultiplikation im mathematischen Modell assoziativ, in IEEE-754-Arithmetik aber nicht automatisch exakt umgruppierbar.

## Algebra Inspector (experimentell)

Der Inspector liest den übersetzten AST, **führt ihn aber nicht aus**. Er dokumentiert formale Kommutatorentwicklungen, überprüft kleine ganzzahlige 2D-Geometriebeispiele und kontrolliert Dimensionsexponenten literaler SI-Größen. Jeder Befund nennt Voraussetzungen. Insbesondere sind formale Entwicklungen keine erlaubten AST-Rewrites bei veränderlichen Bindungen oder Seiteneffekten. Ergebnisse erscheinen im einklappbaren Dialektbereich von FJ@Studio.

## Interaktive App zum Teil 17

[App-Quelltext](../examples/apps/17.fjnice) · [FJ@Studio](https://jamitzky.github.io/fjson/web/)

Im Studio **Apps → Handbook Apps → Teil 17** öffnen. Über **FJ@nice-Quelltext** lassen sich die Ausdrücke und Unicode-Operatoren untersuchen und verändern. Die App rechnet lokal und benötigt keine Anmeldung.
