# FJ@ – The Art of Programmable JSON

*From Functional and Relational Programming to Scientific Computing and Artificial Intelligence*

**FJSON & FJ@nice · Core 0.3 · Erste Ausgabe (in Arbeit)**

Eine Semantik. Zwei Schreibweisen. Eine erweiterbare Bibliothek.

Dieses lebende Handbuch verbindet Lehrbuch, Referenz, Cookbook und Architekturhandbuch. Es beginnt ohne Vorkenntnisse und führt über funktionale, arrayorientierte und relationale Programmierung zu Mathematik, Web, wissenschaftlichem Rechnen und KI. Die deutschsprachige Fassung ist zunächst die redaktionelle Basis; eine englische Ausgabe ist vorgesehen.

[Studio öffnen](https://jamitzky.github.io/fjson/web/) · [Redaktionsleitfaden](EDITORIAL.md) · [Quelleninventar](SOURCES.md) · [Maschinenlesbarer Index](contents.json)

## Inhaltsverzeichnis

### [Teil 1 – Die Idee hinter FJ@](01-philosophy/README.md)

1. [Warum noch eine Programmiersprache?](01-philosophy/001-why-fj.md)
2. [JSON als universelle Sprache](01-philosophy/002.md)
3. [Programme sind Daten, Daten sind Programme](01-philosophy/003.md)
4. [FJSON und FJ@nice – zwei Schreibweisen, eine Semantik](01-philosophy/004.md)
5. [Der minimale Sprachkern](01-philosophy/005.md)
6. [Eine gemeinsame Sprache für Menschen, Maschinen und KI](01-philosophy/006.md)

### [Teil 2 – Getting Started](02-getting-started/README.md)

7. [Installation und Online-Studio](02-getting-started/007.md)
8. [Das erste Programm: Hello, World!](02-getting-started/008.md)
9. [Editoren, Shells und Datenfenster](02-getting-started/009.md)
10. [Programme ausführen und Ergebnisse untersuchen](02-getting-started/010.md)
11. [Zwischen FJSON und FJ@nice übersetzen](02-getting-started/011.md)
12. [Programme speichern und laden](02-getting-started/012.md)
13. [Die selbstbeschreibende Bibliothek entdecken](02-getting-started/013.md)

### [Teil 3 – Die Grundlagen der Sprache](03-language/README.md)

14. [Zahlen, Strings und Wahrheitswerte](03-language/014.md)
15. [Arrays und Objekte](03-language/015.md)
16. [Namen, Referenzen und Variablen](03-language/016.md)
17. [Auswertung und Quoting](03-language/017.md)
18. [Deklarationen und lokale Bindungen](03-language/018.md)
19. [Funktionen und Parameter](03-language/019.md)
20. [Lexikalische Gültigkeitsbereiche und Closures](03-language/020.md)
21. [Bedingungen und Fallunterscheidungen](03-language/021.md)
22. [Rekursion und rekursive Bindungen](03-language/022.md)
23. [Fehler und Fehlerbehandlung](03-language/023.md)
24. [Präfix-, Infix- und Postfixnotation](03-language/024.md)
25. [Pipes und Platzhalter](03-language/025.md)

### [Teil 4 – Funktionales Programmieren](04-functional/README.md)

26. [Funktionen als Werte](04-functional/026.md)
27. [Funktionen höherer Ordnung](04-functional/027.md)
28. [Map, Filter und Reduce](04-functional/028.md)
29. [Funktionskomposition](04-functional/029.md)
30. [Deklarative Datenverarbeitung](04-functional/030.md)
31. [Funktionale Entwurfsmuster](04-functional/031.md)
32. [Reinheit, Zustände und Seiteneffekte](04-functional/032.md)
33. [Von imperativen zu funktionalen Algorithmen](04-functional/033.md)

### [Teil 5 – Thinking in Arrays: J und APL](05-array-programming/README.md)

34. [Die Philosophie von APL und J](05-array-programming/034.md)
35. [Monaden und Dyaden](05-array-programming/035.md)
36. [Verben, Adverben und Konjunktionen](05-array-programming/036.md)
37. [Tacit Programming](05-array-programming/037.md)
38. [Atop – Funktionsverkettung](05-array-programming/038.md)
39. [Hooks – zwei Wege durch eine Funktion](05-array-programming/039.md)
40. [Forks – Funktionen als Rechenbäume](05-array-programming/040.md)
41. [Each, Insert und Scan](05-array-programming/041.md)
42. [Vektoren und Matrizen](05-array-programming/042.md)
43. [Statistik ohne explizite Schleifen](05-array-programming/043.md)
44. [Die J-Modulbibliothek](05-array-programming/044.md)
45. [Von klassischem J zu FJ@nice](05-array-programming/045.md)

### [Teil 6 – Programmierbare Mathematik](06-mathematics/README.md)

46. [Operatoren sind Funktionen](06-mathematics/046.md)
47. [Lokale Algebren](06-mathematics/047.md)
48. [Typen und eigene Datentypen](06-mathematics/048.md)
49. [Multiple Dispatch](06-mathematics/049.md)
50. [Überladen mathematischer Operatoren](06-mathematics/050.md)
51. [Komplexe Zahlen als eigene Algebra](06-mathematics/051.md)
52. [Vektor- und Matrixalgebren](06-mathematics/052.md)
53. [Alternative Rechenregeln und Halbringe](06-mathematics/053.md)
54. [Algebraische Eigenschaften in der Function Registry](06-mathematics/054.md)

### [Teil 7 – Thinking in Logic: Prolog und Relationen](07-logic/README.md)

55. [Die logische Denkweise](07-logic/055.md)
56. [Logische Variablen: !X](07-logic/056.md)
57. [Fakten, Regeln und Relationen](07-logic/057.md)
58. [Unifikation](07-logic/058.md)
59. [Goals und Wahrheitswerte](07-logic/059.md)
60. [Konjunktion und Disjunktion](07-logic/060.md)
61. [Backtracking und Suchbäume](07-logic/061.md)
62. [Finden mehrerer Lösungen](07-logic/062.md)
63. [Logische Gültigkeitsbereiche](07-logic/063.md)
64. [Verzögerte Bedingungen](07-logic/064.md)
65. [Logik und numerische Berechnungen](07-logic/065.md)
66. [Prolog, miniKanren und FJSON im Vergleich](07-logic/066.md)
67. [Grenzen der aktuellen relationalen Laufzeit](07-logic/067.md)

### [Teil 8 – JSON als Datenbank und Graph](08-graphs/README.md)

68. [JSON als relationales Datenmodell](08-graphs/068.md)
69. [Pattern Matching](08-graphs/069.md)
70. [Partielle Objektmuster](08-graphs/070.md)
71. [Relationale Abfragen über Arrays](08-graphs/071.md)
72. [Pfade durch verschachtelte Daten](08-graphs/072.md)
73. [JSON als Graph interpretieren](08-graphs/073.md)
74. [Knoten, Kanten und Referenzen](08-graphs/074.md)
75. [Graphabfragen](08-graphs/075.md)
76. [Beziehungen und Wissensgraphen](08-graphs/076.md)
77. [Empfehlungssysteme](08-graphs/077.md)
78. [JSON-Graphen als Wissensspeicher für KI](08-graphs/078.md) *(Ausblick / zu prüfen)*

### [Teil 9 – Module und Bibliotheken](09-modules/README.md)

79. Sprachkern und Bibliothek
80. Namensräume
81. Importieren von Modulen
82. JSONL als Modulformat
83. Eigene Bibliotheken entwickeln
84. Die Function Registry
85. Signaturen, Typinformationen und Dokumentation
86. Introspektion und Selbstbeschreibung
87. Wiederverwendbare Softwarekomponenten

### [Teil 10 – Web und interaktive Anwendungen](10-web/README.md)

88. HTML als JSON-Baum
89. Das DOM-Modul
90. Dokumente dynamisch erzeugen
91. DOM-Abfragen und Manipulation
92. Event Handling und Callbacks
93. SVG und wissenschaftliche Diagramme
94. Interaktive Benutzeroberflächen
95. Dashboards mit FJ@
96. Externe JavaScript-Bibliotheken als Erweiterung *(Ausblick / zu prüfen)*
97. Ausblick: D3.js, Plotly und SQLite *(Ausblick / zu prüfen)*

### [Teil 11 – Scientific Computing und Performance](11-scientific-computing/README.md)

98. Numerische Programmierung
99. Numerische Genauigkeit und Zahlentypen
100. Der WebAssembly-Compiler
101. Vom JSON-AST zum WASM-Binary
102. Hybride Ausführung
103. Loop Fusion
104. Lineare Speicherbereiche
105. SIMD-Vektorisierung
106. Arrays als Eingabe und Ausgabe
107. Matrixmultiplikation
108. Benchmarks und Performanceanalyse
109. Ausblick: native Backends, GPU und HPC *(Ausblick / zu prüfen)*

### [Teil 12 – Security by Design](12-security/README.md)

110. Warum Sicherheit Teil des Sprachdesigns ist
111. Reine Funktionen und externe Effekte
112. Capabilities und Grants
113. Datei-, Prozess- und Netzwerkzugriffe
114. Host-Adapter
115. Ressourcenlimits
116. Sichere Browser-Integration
117. Vertrauensgrenzen und Sandbox-Konzepte
118. Analyse von KI-generierten Programmen *(Ausblick / zu prüfen)*
119. Ausblick: formale Verifikation mit Lean *(Ausblick / zu prüfen)*

### [Teil 13 – FJ@ und künstliche Intelligenz](13-artificial-intelligence/README.md)

120. Warum LLMs eine ausführbare Sprache benötigen *(Ausblick / zu prüfen)*
121. JSON als Schnittstelle zwischen Denken und Handeln *(Ausblick / zu prüfen)*
122. Strukturierte Programmgenerierung durch LLMs *(Ausblick / zu prüfen)*
123. Selbstbeschreibende Funktionen als Tool-Schnittstelle *(Ausblick / zu prüfen)*
124. Symbolisches Schließen und neuronale Modelle *(Ausblick / zu prüfen)*
125. Neuro-symbolische Programmierung *(Ausblick / zu prüfen)*
126. Programme als Wissensrepräsentation *(Ausblick / zu prüfen)*
127. Agentische Workflows *(Ausblick / zu prüfen)*
128. Kontrollierte LLM-zu-LLM-Aufrufe *(Ausblick / zu prüfen)*
129. Verifizierbare KI-generierte Programme *(Ausblick / zu prüfen)*
130. Kleine Sprachmodelle und ausführbares Wissen *(Ausblick / zu prüfen)*
131. FJ@ als universelle Zwischensprache für KI-Systeme *(Ausblick / zu prüfen)*

### [Teil 14 – The FJ@ Cookbook](14-cookbook/README.md)

132. Ein programmierbarer Taschenrechner
133. Ein statistischer Datenanalysator
134. Eine komplexe Zahlenbibliothek
135. Ein symbolisches Gleichungssystem *(Ausblick / zu prüfen)*
136. Eine Genealogie-Datenbank
137. Ein interaktiver JSON-Explorer
138. Ein regelbasiertes Expertensystem
139. Ein wissenschaftliches Dashboard
140. Der Lorenz-Attraktor
141. Die logistische Abbildung und ihr Bifurkationsdiagramm
142. Mandelbrot und Julia-Mengen
143. Eine numerische Simulation mit WASM
144. Ein kleiner KI-Agent mit kontrollierten Werkzeugen *(Ausblick / zu prüfen)*

### [Teil 15 – Inside FJ@](15-internals/README.md)

145. Die Architektur des Interpreters
146. Die formale Grammatik
147. Die Auswertungssemantik
148. Der Python-Interpreter
149. Die JavaScript-Referenzimplementierung
150. Die TypeScript-Schnittstelle
151. Der FJ@nice-Compiler
152. Pretty Printing und Roundtrip-Übersetzung
153. Der Modul-Loader
154. Die Implementierung der Unifikation
155. Der WebAssembly-Compiler im Detail
156. Architektur von FJ@Studio
157. Die Standalone-HTML-Distribution
158. Konformitätstests
159. Eigene Backends entwickeln *(Ausblick / zu prüfen)*
160. Die Weiterentwicklung der Sprache

### [Anhänge – The FJ@ Reference](appendices/README.md)

- A. FJSON Core 0.3 – normative Spezifikation
- B. Formale Grammatik in EBNF
- C. FJ@nice-Syntaxreferenz
- D. Operatoren und Präzedenz
- E. Vollständige Funktionsreferenz
- F. J-Modulreferenz
- G. Logik- und Graphbibliothek
- H. DOM-Bibliothek
- I. Python- und JavaScript-API
- J. Fehlertypen und Sicherheitsmodell
- K. FJ@ für Python-Programmierer
- L. FJ@ für Lisp-Programmierer
- M. FJ@ für APL- und J-Programmierer
- N. FJ@ für Prolog-Programmierer
- O. Glossar
- P. Literaturverzeichnis und Index

## Status

Das Inhaltsverzeichnis ist der redaktionelle Plan, kein Nachweis bereits implementierter Funktionen. Kapitel 1–78 liegen als erste Entwürfe vor; die weiteren Kapitel werden aus den Quellen neu erarbeitet. Core, Grammatik und Semantik bleiben normativ. Geplante Features werden ausdrücklich gekennzeichnet.
