# N. FJ@ für Prolog-Programmierer

[← Inhaltsverzeichnis](../README.md)

## Fakten, Variablen, Anfragen

Eine Prolog-Faktenliste parent(alice,bob), parent(alice,carol) kann als JSON-Array von Paaren dargestellt werden.

```text
run(10,!X,
  membero([["alice","bob"],["alice","carol"]],
          ["alice",!X]))
```

Ergebnis: ["bob","carol"].

Konjunktion wird als conj, Disjunktion als choice und Gleichheit als unify formuliert. Regeln sind Funktionen, die Goals erzeugen. Das System besitzt keine allgemeine rekursive Prolog-Klauseldatenbank, keinen Cut und keine automatische Rückwärtslösung beliebiger Arithmetik.

[Teil VII](../07-logic/README.md) · [Prolog-Primer](../../FJSON_PROLOG_PRIMER.md).
