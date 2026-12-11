# D. Operatoren und Präzedenz

[← Inhaltsverzeichnis](../README.md)

## Bindungsstärke von stark nach schwach

1. Aufruf, Index, Pipe
2. Potenz ^ (rechtsassoziativ)
3. Unäres Minus
4. Multiplikation und Division
5. Addition und Subtraktion
6. Sonstige benannte Dyaden .op.
7. Vergleiche
8. and
9. or

Andere Infixoperatoren assoziieren links. -2^2 ergibt -4, (-2)^2 ergibt 4. 2^3^2 entspricht 2^(3^2). Ein unmittelbar vor einer Zahl stehendes Minus kann als negatives Literal übersetzt werden. Operatoren sind Namensaliase; lokale Umbindung verändert die Operation, nicht die Gruppierung.

[Normative Frontend-Beschreibung](../../studio/README.md) · [Kapitel 25](../03-foundations/025.md).
