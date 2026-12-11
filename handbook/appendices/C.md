# C. FJ@nice-Syntaxreferenz

[← Inhaltsverzeichnis](../README.md)

## Kompakte Syntaxkarte

- Referenz: `x` entspricht `"@x"`.
- Deklaration: `x := 42` entspricht `{"@x":42}`.
- Lambda: `x -> x*x` entspricht `["@function",["@x"],["@times","@x","@x"]]`.
- Aufruf: `f(a,b)` entspricht `["@f","@a","@b"]`.
- Index: `a[i]` entspricht `["@get","@a","@i"]`.
- Pipeline: `9|sqrt` entspricht `["@sqrt",9]`.
- Lokale Bindung: `let({x:=2},x*x)` ergibt 4.
- Rekursive Bindungen: `letrec({f:=x->if(x==0,1,x*f(x-1))},f(5))` ergibt 120.
- Logische Variable: `!X`; der zitierte String `"!X"` bleibt Text.
- Namespace: `plus@math(1,2)` nach explizitem Import.
- `do ... end` ist syntaktischer Zucker für eine lokale sequenzielle Auswertung.
- `core(...)` bettet nicht direkt ausdrückbare JSON-Kernformen ein.

[Frontend-Dokumentation](../../studio/README.md) · [Kapitel 151](../15-internals/151.md). Die Beispiele sind eine Kurzreferenz; die gemeinsame Testsuite bleibt der ausführbare Vertrag.
