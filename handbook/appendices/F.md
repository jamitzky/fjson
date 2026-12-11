# F. J-Modulreferenz

[← Inhaltsverzeichnis](../README.md)

## Acht Exporte des J-Moduls

- identity@j(y): y
- atop@j(f,g): y -> f(g(y))
- hook@j(f,g): y -> f(y,g(y))
- fork@j(f,g,h): y -> g(f(y),h(y))
- fork2@j(f,g,h): (x,y) -> g(f(x,y),h(x,y))
- each@j(f): xs -> map(f,xs)
- insert@j(f): Linksreduktion einer nichtleeren Liste
- curry@j(f,side,value): bindet die linke oder rechte Seite

Import über den Host-Loader; keine automatische Rank-Semantik oder implizite Train-Auflösung. Beispiel nach Import: let({s:=insert@j(plus)},s([1,2,3])) ergibt 6.

[J_MODULE.md](../../J_MODULE.md) · [Modulquelltext](../../modules/j.fjsonl) · [Teil V](../05-array-programming/README.md).
