# K. FJ@ für Python-Programmierer

[← Inhaltsverzeichnis](../README.md)

## Übersetzung vertrauter Muster

- Python: [x*x for x in range(5)] → FJ@nice: map(x->x*x,range(5))
- Python: sum(xs) → reduce(plus,xs,0)
- Python: lambda x: x+1 → x->x+1
- Python: a if cond else b → if(cond,a,b)
- Python: data["key"] → data["key"]

range erzeugt hier ein Array und kein lazy Python-range-Objekt. Python-Listen und FJSON-Datenarrays unterscheiden sich bei führenden @-Namen im JSON-AST. Es gibt keine automatische Python-Importfunktion, kein Python-eval und keine implizite Dateiberechtigung.

Beginne mit [Teil III](../03-foundations/README.md) und [Teil IV](../04-functional-programming/README.md).
