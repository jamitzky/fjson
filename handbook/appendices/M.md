# M. FJ@ für APL- und J-Programmierer

[← Inhaltsverzeichnis](../README.md)

## Von Array-Denken zu expliziten Kombinatoren

- J: +/ y → insert@j(plus)(y) konzeptionell; in FJ@nice die erzeugte Funktion zunächst binden.
- Elementweise Quadrate → map(x->x*x,xs).
- Monadischer Fork → fork@j(f,g,h).
- Dyadischer Fork → fork2@j(f,g,h).

Beispiel nach Import: let({f:=insert@j(plus)},f([1,2,3])) ergibt 6.

FJSON übernimmt keine implizite Rank-/Cell-Semantik oder vollständige J-Train-Syntax. Broadcasting in der Studio-Tensorbibliothek ist eine separate Funktionalität.

[Teil V](../05-array-programming/README.md) · [J-Modul](../../J_MODULE.md).
