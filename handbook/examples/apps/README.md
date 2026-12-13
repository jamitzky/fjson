# Interaktive Apps zum Handbuch

[FJ@Studio](https://jamitzky.github.io/fjson/web/?handbook-app=1) bietet unter **Apps → Handbook Apps** zu jedem der 17 Teile eine Demo. Jeder Eintrag öffnet eine App, ihren editierbaren FJ@nice-Quelltext und den passenden Handbuchabschnitt. Direkte Links haben die Form `https://jamitzky.github.io/fjson/web/?handbook-app=N` mit einer Teilnummer von 1 bis 17.

| Teil | App | Ausprobieren | FJ@nice im Quelltext |
| ---: | --- | --- | --- |
| 1 | Programme als Daten | Ausdruck und Datenbaum vergleichen | Listen, `:=`, Auswertung |
| 2 | Erste Schritte | Eingabe verdoppeln | `->`, Funktionsaufruf |
| 3 | Sprache und Klammern | Zwei Gruppierungen vergleichen | lokales `⊕`, Präzedenz |
| 4 | Funktionen | Quadratsummen erzeugen | `|`, `map`, `reduce` |
| 5 | Arrays und J | Präfixsummen plotten | `∑`, `range`, `map` |
| 6 | Lokale Algebra | gewöhnliche und Min-plus-Rechnung vergleichen | lokales `⊕` und `⊗` |
| 7 | Logiksuche | Lösungen suchen und begrenzen | `≡`, `∧`, `∈`, `Query` |
| 8 | Graphen | Wege über zwei Kanten suchen | `→`, `∈`, logische Variablen |
| 9 | Module | Bibliotheksfunktionen als Werte aufrufen | `let`, `apply`, Objektzugriff |
| 10 | Webbäume | deklarative UI-Knoten erzeugen | JSON-Bäume, Funktionen |
| 11 | Numerik | einen Diffusionsschritt untersuchen | lokales `⊕`, Plot |
| 12 | Sicherheit | Text eingeben und als Text anzeigen | getrennte Daten und Darstellung |
| 13 | KI Grundlagen | normierte Gewichte beobachten | `map`, `reduce`, Plot |
| 14 | Rezepte | Messwerte filtern und aggregieren | `|`, `filter`, `reduce` |
| 15 | Compilerblick | Quellform und FJSON-Baum vergleichen | Syntax, `:=`, AST |
| 16 | Ringlabor | Masse auf einem Ring transportieren | `→`, `∈`, `Query` |
| 17 | Dialekte | geometrische und logische Bedeutung vergleichen | lokales `∧`, `≡`, `∨` |

Die Apps sind bewusst klein. Teil 9 zeigt eine lokal gebundene Bibliothek als Objekt. Der Modul-Loader aus dem Handbuch benötigt einen separaten Import außerhalb der isolierten App. Teil 13 demonstriert die Normierung von Gewichten, ohne ein neuronales Modell auszuführen. Die Diffusion in Teil 11 behandelt einen einzelnen Zeitschritt mit festen Randwerten.

Jede Datei hier ist eine eigenständige FJ@nice-App mit `initialState`, `view(state)` und `update(state,event)`. Die Galerie öffnet diese Apps im selben isolierten App-Interpreter wie selbst erstellte Apps. Änderungen im Quelltext bleiben zunächst im Editor und lassen sich über **Apps → Preview app from editor** ausprobieren. Die Galerie verwendet weiterhin die geprüfte Originalversion.
