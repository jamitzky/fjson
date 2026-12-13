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

79. [Sprachkern und Bibliothek](09-modules/079.md)
80. [Namensräume](09-modules/080.md)
81. [Importieren von Modulen](09-modules/081.md)
82. [JSONL als Modulformat](09-modules/082.md)
83. [Eigene Bibliotheken entwickeln](09-modules/083.md)
84. [Die Function Registry](09-modules/084.md)
85. [Signaturen, Typinformationen und Dokumentation](09-modules/085.md)
86. [Introspektion und Selbstbeschreibung](09-modules/086.md)
87. [Wiederverwendbare Softwarekomponenten](09-modules/087.md)

### [Teil 10 – Web und interaktive Anwendungen](10-web/README.md)

88. [HTML als JSON-Baum](10-web/088.md)
89. [Das DOM-Modul](10-web/089.md)
90. [Dokumente dynamisch erzeugen](10-web/090.md)
91. [DOM-Abfragen und Manipulation](10-web/091.md)
92. [Event Handling und Callbacks](10-web/092.md)
93. [SVG und wissenschaftliche Diagramme](10-web/093.md)
94. [Interaktive Benutzeroberflächen](10-web/094.md)
95. [Dashboards mit FJ@](10-web/095.md)
96. [Externe JavaScript-Bibliotheken als Erweiterung](10-web/096.md) *(Ausblick / zu prüfen)*
97. [Ausblick: D3.js, Plotly und SQLite](10-web/097.md) *(Ausblick / zu prüfen)*

### [Teil 11 – Scientific Computing und Performance](11-scientific-computing/README.md)

98. [Numerische Programmierung](11-scientific-computing/098.md)
99. [Numerische Genauigkeit und Zahlentypen](11-scientific-computing/099.md)
100. [Der WebAssembly-Compiler](11-scientific-computing/100.md)
101. [Vom JSON-AST zum WASM-Binary](11-scientific-computing/101.md)
102. [Hybride Ausführung](11-scientific-computing/102.md)
103. [Loop Fusion](11-scientific-computing/103.md)
104. [Lineare Speicherbereiche](11-scientific-computing/104.md)
105. [SIMD-Vektorisierung](11-scientific-computing/105.md)
106. [Arrays als Eingabe und Ausgabe](11-scientific-computing/106.md)
107. [Matrixmultiplikation](11-scientific-computing/107.md)
108. [Benchmarks und Performanceanalyse](11-scientific-computing/108.md)
109. [Ausblick: native Backends, GPU und HPC](11-scientific-computing/109.md) *(Ausblick / zu prüfen)*

### [Teil 12 – Security by Design](12-security/README.md)

110. [Warum Sicherheit Teil des Sprachdesigns ist](12-security/110.md)
111. [Reine Funktionen und externe Effekte](12-security/111.md)
112. [Capabilities und Grants](12-security/112.md)
113. [Datei-, Prozess- und Netzwerkzugriffe](12-security/113.md)
114. [Host-Adapter](12-security/114.md)
115. [Ressourcenlimits](12-security/115.md)
116. [Sichere Browser-Integration](12-security/116.md)
117. [Vertrauensgrenzen und Sandbox-Konzepte](12-security/117.md)
118. [Analyse von KI-generierten Programmen](12-security/118.md) *(Ausblick / zu prüfen)*
119. [Ausblick: formale Verifikation mit Lean](12-security/119.md) *(Ausblick / zu prüfen)*

### [Teil 13 – FJ@ und künstliche Intelligenz](13-artificial-intelligence/README.md)

120. [Warum LLMs eine ausführbare Sprache benötigen](13-artificial-intelligence/120.md) *(Ausblick / zu prüfen)*
121. [JSON als Schnittstelle zwischen Denken und Handeln](13-artificial-intelligence/121.md) *(Ausblick / zu prüfen)*
122. [Strukturierte Programmgenerierung durch LLMs](13-artificial-intelligence/122.md) *(Ausblick / zu prüfen)*
123. [Selbstbeschreibende Funktionen als Tool-Schnittstelle](13-artificial-intelligence/123.md) *(Ausblick / zu prüfen)*
124. [Symbolisches Schließen und neuronale Modelle](13-artificial-intelligence/124.md) *(Ausblick / zu prüfen)*
125. [Neuro-symbolische Programmierung](13-artificial-intelligence/125.md) *(Ausblick / zu prüfen)*
126. [Programme als Wissensrepräsentation](13-artificial-intelligence/126.md) *(Ausblick / zu prüfen)*
127. [Agentische Workflows](13-artificial-intelligence/127.md) *(Ausblick / zu prüfen)*
128. [Kontrollierte LLM-zu-LLM-Aufrufe](13-artificial-intelligence/128.md) *(Ausblick / zu prüfen)*
129. [Verifizierbare KI-generierte Programme](13-artificial-intelligence/129.md) *(Ausblick / zu prüfen)*
130. [Kleine Sprachmodelle und ausführbares Wissen](13-artificial-intelligence/130.md) *(Ausblick / zu prüfen)*
131. [FJ@ als universelle Zwischensprache für KI-Systeme](13-artificial-intelligence/131.md) *(Ausblick / zu prüfen)*

### [Teil 14 – The FJ@ Cookbook](14-cookbook/README.md)

132. [Ein programmierbarer Taschenrechner](14-cookbook/132.md)
133. [Ein statistischer Datenanalysator](14-cookbook/133.md)
134. [Eine komplexe Zahlenbibliothek](14-cookbook/134.md)
135. [Ein symbolisches Gleichungssystem](14-cookbook/135.md) *(Ausblick / zu prüfen)*
136. [Eine Genealogie-Datenbank](14-cookbook/136.md)
137. [Ein interaktiver JSON-Explorer](14-cookbook/137.md)
138. [Ein regelbasiertes Expertensystem](14-cookbook/138.md)
139. [Ein wissenschaftliches Dashboard](14-cookbook/139.md)
140. [Der Lorenz-Attraktor](14-cookbook/140.md)
141. [Die logistische Abbildung und ihr Bifurkationsdiagramm](14-cookbook/141.md)
142. [Mandelbrot und Julia-Mengen](14-cookbook/142.md)
143. [Eine numerische Simulation mit WASM](14-cookbook/143.md)
144. [Ein kleiner KI-Agent mit kontrollierten Werkzeugen](14-cookbook/144.md) *(Ausblick / zu prüfen)*

### [Teil 15 – Inside FJ@](15-internals/README.md)

145. [Die Architektur des Interpreters](15-internals/145.md)
146. [Die formale Grammatik](15-internals/146.md)
147. [Die Auswertungssemantik](15-internals/147.md)
148. [Der Python-Interpreter](15-internals/148.md)
149. [Die JavaScript-Referenzimplementierung](15-internals/149.md)
150. [Die TypeScript-Schnittstelle](15-internals/150.md)
151. [Der FJ@nice-Compiler](15-internals/151.md)
152. [Pretty Printing und Roundtrip-Übersetzung](15-internals/152.md)
153. [Der Modul-Loader](15-internals/153.md)
154. [Die Implementierung der Unifikation](15-internals/154.md)
155. [Der WebAssembly-Compiler im Detail](15-internals/155.md)
156. [Architektur von FJ@Studio](15-internals/156.md)
157. [Die Standalone-HTML-Distribution](15-internals/157.md)
158. [Konformitätstests](15-internals/158.md)
159. [Eigene Backends entwickeln](15-internals/159.md) *(Ausblick / zu prüfen)*
160. [Die Weiterentwicklung der Sprache](15-internals/160.md)

### [Teil 16 – The Art of Mathematical Programming](16-mathematical-programming/README.md)

161. [Unicode as a Programming Language](16-mathematical-programming/161.md)
162. [Designing Your Own Operators](16-mathematical-programming/162.md)
163. [Mathematical Notation and Operator Precedence](16-mathematical-programming/163.md)
164. [Programming with Algebras](16-mathematical-programming/164.md)
165. [Multiple Dispatch and Mathematical Structures](16-mathematical-programming/165.md)
166. [Arrays, Tensors and Index Notation](16-mathematical-programming/166.md)
167. [Sets as Data and Functions](16-mathematical-programming/167.md)
168. [Logic as Algebra](16-mathematical-programming/168.md)
169. [Relational Algebra and Databases](16-mathematical-programming/169.md)
170. [Graphs as Relations and Matrices](16-mathematical-programming/170.md)
171. [Semirings and Generalized Matrix Multiplication](16-mathematical-programming/171.md)
172. [Symbolic Mathematics](16-mathematical-programming/172.md)
173. [Automatic and Symbolic Differentiation](16-mathematical-programming/173.md)
174. [Differential Forms and Geometric Algebra](16-mathematical-programming/174.md)
175. [Operators, Hilbert Spaces and Quantum Mechanics](16-mathematical-programming/175.md)
176. [Dynamical Systems and Chaos](16-mathematical-programming/176.md)
177. [Declarative HTML and Tree Algebra](16-mathematical-programming/177.md)
178. [Scientific Visualization as Composition](16-mathematical-programming/178.md)
179. [Building Your Own Mathematical Language](16-mathematical-programming/179.md)
180. [The Art of Programmable Mathematics](16-mathematical-programming/180.md)

### [Teil 17 – Mathematical Dialects and Domain-Specific Languages](17-dialects/README.md)

181. [FJ@Tensor – tensor](17-dialects/181.md)
182. [FJ@Geo – geo](17-dialects/182.md)
183. [FJ@Quantum – quantum](17-dialects/183.md)
184. [FJ@Stat – stat](17-dialects/184.md)
185. [FJ@Category – category](17-dialects/185.md)
186. [FJ@DSP – dsp](17-dialects/186.md)
187. [FJ@Flow – flow](17-dialects/187.md)
188. [FJ@Units – units](17-dialects/188.md)
189. [FJ@Logic – logic](17-dialects/189.md)
190. [FJ@Math – math](17-dialects/190.md)
191. [FJ@Neural – neural](17-dialects/191.md)

### [Anhänge – The FJ@ Reference](appendices/README.md)

- [A. FJSON Core 0.3 – normative Spezifikation](appendices/A.md)
- [B. Formale Grammatik in EBNF](appendices/B.md)
- [C. FJ@nice-Syntaxreferenz](appendices/C.md)
- [D. Operatoren und Präzedenz](appendices/D.md)
- [E. Vollständige Funktionsreferenz](appendices/E.md)
- [F. J-Modulreferenz](appendices/F.md)
- [G. Logik- und Graphbibliothek](appendices/G.md)
- [H. DOM-Bibliothek](appendices/H.md)
- [I. Python- und JavaScript-API](appendices/I.md)
- [J. Fehlertypen und Sicherheitsmodell](appendices/J.md)
- [K. FJ@ für Python-Programmierer](appendices/K.md)
- [L. FJ@ für Lisp-Programmierer](appendices/L.md)
- [M. FJ@ für APL- und J-Programmierer](appendices/M.md)
- [N. FJ@ für Prolog-Programmierer](appendices/N.md)
- [O. Glossar](appendices/O.md)
- [P. Literaturverzeichnis und Index](appendices/P.md)

- [Q. WASM- und Tensor-Funktionsreferenz](appendices/Q.md)
- [R. Transformer, LLM-Inference und LLM-Inspector](appendices/R.md)
- [S. WebGPU und Hardware-Backends](appendices/S.md)

[Interaktive Apps zu allen Handbuchteilen](https://jamitzky.github.io/fjson/web/) öffnen sich im Studio unter **Apps → Handbook Apps**. Ihre [FJ@nice-Quellen](examples/apps/) lassen sich direkt im Editor verändern.

## Status

Alle 180 Hauptkapitel und 19 Anhänge liegen als vertiefte Entwürfe vor. Beispiele werden in CI geprüft; die normativen Quellen bleiben maßgeblich. Geplante Features sind als solche gekennzeichnet.
