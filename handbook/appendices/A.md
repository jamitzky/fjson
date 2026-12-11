# A. FJSON Core 0.3 – normative Spezifikation

[← Inhaltsverzeichnis](../README.md)

Dies ist der Einstieg in die normative Spezifikation. Die vollständigen, maßgeblichen Quellen werden direkt aus dem Repository in die Online-Ausgabe übernommen; sie bleiben unverändert.

## Orientierung

- JSON ist Quellformat und AST.
- Referenzen beginnen mit @, logische Variablen folgen dem Muster ![A-Z][A-Za-z0-9_]*.
- Die neun Special Forms sind quote, function, let, letrec, if, and, or, try und apply.
- Deklarationen sind geordnet; Closures sind lexikalisch.
- Normale Aufrufe werten Argumente von links nach rechts aus.
- Externe Effekte benötigen eine Host-Policy.

## Maßgebliche Spezifikation

[CORE.md](../../CORE.md) · [SEMANTICS.md](../../SEMANTICS.md). Bei Widersprüchen ist nicht das Handbook, sondern die normative Quelle maßgeblich.
