# Redaktionsleitfaden

## Ziel und Zielgruppe

Ein zusammenhängendes Lehrbuch statt einer Sammlung umbenannter README-Dateien. Der Einstieg setzt keine FJ@-Kenntnisse voraus. Fortgeschrittene Leser können über den Index direkt zu einem Paradigma, zur API oder zu einem Rezept springen.

## Kapitelkonvention

1. Motivation: Welche Frage löst dieses Konzept?
2. Lernziele und Voraussetzungen (Links auf frühere Kapitel).
3. Intuitive Erklärung, danach präzise Semantik.
4. Kleine ausführbare Beispiele, möglichst in FJSON und FJ@nice mit erwartetem Ergebnis.
5. Visualisierung oder praktisches Beispiel, sofern es einen Mehrwert liefert.
6. Typische Fehler, Grenzen und Sicherheitsaspekte.
7. Übungen mit getrennten Lösungen.
8. Zusammenfassung und Quellenlinks.

Beispiele erhalten stabile IDs; zukünftige Build-Werkzeuge sollen sie in Studio, CI und der LLM-Ausgabe wiederverwenden. Bei nicht portablen Beispielen Runtime, Modul, Capability und Backend ausdrücklich nennen. Fehlerbeispiele erhalten den erwarteten Fehlertyp. Ein Codeblock allein ist noch kein getestetes Beispiel.

## Fakten und Status

- **Core 0.3:** [CORE](../CORE.md), [Grammatik](../GRAMMAR.ebnf) und [Semantik](../SEMANTICS.md) bleiben normativ; das Handbook erklärt, ersetzt sie aber nicht.
- **Bibliothek:** Registry, Implementation und Konformitätsfälle gemeinsam prüfen. Neue Funktionen nicht mit Special Forms verwechseln.
- **Host-spezifisch:** Python-Adapter, Studio-DOM und WASM-Integration nicht als portable Kernfunktionen darstellen.
- **Experimentell:** WASM unterstützt definierte numerische Teilmengen; Grenzen und Fallbacks dokumentieren. Frühere Aussagen über fehlendes SIMD mit späterer SIMD-Implementierung abgleichen; Benchmarks mit Umgebung, Datum und Messmethode beschreiben.
- **Ausblick/Forschung:** D3, Plotly, SQLite, Lean, allgemeine LLM-Aufrufe, native GPU-/HPC-Backends und agentische Systeme nicht als fertig darstellen, solange Belege fehlen. Geplante Cookbook-Beispiele zunächst auf Machbarkeit prüfen.
- Dokumentationswidersprüche durch Abgleich mit Code und Tests auflösen, nicht durch stillschweigende Sprachänderung. Insbesondere Syntaxentscheidungen wie do/end anhand der tatsächlichen Compiler prüfen.

## Publikationsplan

Eine Markdown-Quelldatei pro Kapitel; stabile Kapitelnummern und Pfade im contents.json. Die Teil-README-Dateien dienen als Navigationsseiten. Deutsch zuerst, Englisch nach redaktioneller Stabilisierung. Geplante Ausgaben: GitHub Pages HTML, online lesbares Handbook im Studio-Doku-Tab (keine Kapitel im Offline-Download), PDF, EPUB und maschinenlesbare LLM-Edition. Der HTML-Build und die Online-Studio-Anbindung werden separat gepflegt. Übersetzung, PDF und EPUB bleiben Folgeschritte. Portable Beispiele werden in Python und JavaScript gegen gemeinsame Fixtures geprüft; host-spezifische Beispiele benötigen eigene Testfälle.

## Definition of done für ein Kapitel

- Alle benötigten Quellen ausgewertet; redundante Einführungen durch Querverweise ersetzt.
- Aussagen gegen Kern, Bibliothek und Tests geprüft.
- Codebeispiele und erwartete Ergebnisse in den betreffenden Laufzeiten geprüft.
- Begriffe, Syntax und Verweise konsistent; Status und Grenzen klar benannt.
- Indexstatus erst nach Prüfung von planned über draft zu reviewed und published ändern.

## Erweiterte Kapitel

Das Feld editorialStage=expanded kennzeichnet ausführlichere Lehrtexte, nicht eine abgeschlossene Fachprüfung. Portable Beispiele erhalten IDs im Kapitelindex und in examples/portable.json. Der JavaScript-Test prüft auch die Übereinstimmung der abgedruckten Codeblöcke und Erwartungen mit den Fixtures. CI muss erfolgreich sein, bevor Beispiele als getestet gelten.
