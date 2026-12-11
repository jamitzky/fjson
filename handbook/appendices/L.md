# L. FJ@ für Lisp-Programmierer

[← Inhaltsverzeichnis](../README.md)

## S-Ausdruck und JSON-AST

- Lisp: (+ 2 3) → FJSON: ["@plus",2,3]
- Lisp: (lambda (x) (* x x)) → ["@function",["@x"],["@times","@x","@x"]]
- Lisp: (quote (+ 2 3)) → ["@quote",["@plus",2,3]]

Die Analogie ist nützlich, aber FJSON verwendet JSON-Records und Arrays, keine Lisp-Cons-Zellen. quote ist eine explizite Kernform. Closures sind Laufzeitwerte und nicht automatisch serialisierbar. Ein allgemeines Makrosystem, Lisp-eval und Lisp-spezifische Wahrheitsregeln gehören nicht zum Kern.

[Kapitel 145](../15-internals/145.md).
