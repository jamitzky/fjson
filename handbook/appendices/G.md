# G. Logik- und Graphbibliothek

[← Inhaltsverzeichnis](../README.md)

## Logische Operationen

- unify(a,b): strukturelle Gleichheitsbedingung mit Occurs-Check.
- choice(g,h): alternative Goals.
- conj(g,h): aufeinanderfolgende Bedingungen.
- run(n,term,goal): höchstens n reifizierte Lösungen.
- membero(items,term): Suche in vorhandenem Array.
- neqo(a,b), ge(a,b): ausgewählte verzögerte Constraints.
- project(f,args,result): funktionale Projektion, keine automatische Umkehrung.

## JSON und Graphen

- matcho(data,pattern): partielle Objektmuster.
- record(fields), some(pattern): verschachtelte Muster.
- patho(data,path,value): Pfad-Wert-Relation.
- graph(data,options): Graphsicht mit optionalen Referenzen.
- nodeo(graph,id,node): Suche über Knoten-ID.
- edgeo(source,key,target): direkte beschriftete Kanten.

Beispiel: run(3,!X,membero([1,2,3],!X)) ergibt [1,2,3]. Die Suche ist auf endliche Goal-Bäume beschränkt; offene Constraints werden nicht als fertige Lösungen ausgegeben.

[LOGIC.md](../../LOGIC.md) · [LOGIC_JSON.md](../../LOGIC_JSON.md) · [GRAPH.md](../../GRAPH.md).
