# D. Operatoren und Präzedenz

[← Inhaltsverzeichnis](../README.md)

## Bindungsstärke von stark nach schwach

1. Aufruf, Index, Pipe
2. Potenz ^ (rechtsassoziativ)
3. Unäres Minus
4. Multiplikation und Division, auch × und ÷ (20)
5. Addition und Subtraktion
6. Freie Symbole, sonstige benannte Dyaden, ∈, .In., .Match. und .Ge. (6)
7. Vergleiche, ≡ und ≠ sowie === und !== (4)
8. .and., ∧ und .And. (2)
9. .or., ∨ und .Or. (1)

Andere Infixoperatoren assoziieren links. -2^2 ergibt -4, (-2)^2 ergibt 4. 2^3^2 entspricht 2^(3^2). Ein unmittelbar vor einer Zahl stehendes Minus kann als negatives Literal übersetzt werden. Operatoren sind Namensaliase; lokale Umbindung verändert die Operation, nicht die Gruppierung.

[Normative Frontend-Beschreibung](../../studio/README.md) · [Kapitel 25](../03-foundations/025.md).

Für eigene Symbole siehe [Kapitel 163](../16-mathematical-programming/163.md). Die relationalen Aliase erzeugen Goals. Die booleschen Formen .and. und .or. werten Bedingungen aus.
