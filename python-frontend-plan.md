# Python-Frontend-Plan für FJScript und fjR

Stand der Planung 18.12.2026. Ziel ist das Python-Paket `fjson-lang` mit eigenständig nutzbaren Compilern für FJScript und fjR. Der Plan ergänzt die bestehenden Studio- und fjR-Pläne. Er autorisiert keine Änderung des eingefrorenen Core 0.3.

## 1. Ausgangslage

- `fjson/fjnice.py` bietet bereits einen Python-Compiler für FJ@nice.
- `studio/fjscript.mjs` exportiert `translateScript` und `FJScriptSyntaxError`.
- `studio/fjr.mjs` exportiert `translateR` und `FJRSyntaxError`. Der Umfang entwickelt sich entlang von `fjR-plan.md` und `studio/FJR.md`.
- `js/test-fjscript.mjs`, `js/test-fjr.mjs` und `tests/fjr_r01.json` liefern bestehende Referenztests. Vor der Portierung alle aktuellen Fixtures und Tests erfassen.
- `pyproject.toml` paketiert `fjson*` für Python ab 3.10. `python -m fjson` führt derzeit JSON-Programme aus.

## 2. Ziel und Grenzen

Die Python-Compiler sollen ohne Node.js, R oder Netzwerk arbeiten. Studio bleibt im Browser lauffähig. Beide Implementierungen erzeugen JSON-kompatible FJSON-Ausdrücke für denselben Core 0.3.

FJScript und fjR sind definierte Teilsprachen. Es gibt keine Zusage vollständiger JavaScript- oder R-Kompatibilität. fjR wird in einem dokumentierten Umfang portiert, der an einen überprüften JavaScript-Stand gebunden ist. Neue Sprachmerkmale erhalten danach eigene Portierungskarten.

Compiler übersetzen ausschließlich Quelltext in ASTs. Sie führen keinen Quelltext als Python aus, importieren keine Host-Ressourcen und erteilen keine Berechtigungen. Ressourcenlimits der Interpreter bleiben wirksam. Die Host-Adapter-Sicherheit bleibt getrennt.

## 3. Vorgesehene Schnittstellen

| Python-Modul | Öffentliche Schnittstelle |
| --- | --- |
| `fjson.fjscript` | `translate_script(source: str) -> object`, `FJScriptSyntaxError` |
| `fjson.fjr` | `translate_r(source: str) -> object`, `FJRSyntaxError` |
| `fjson.fjnice` | Bestehende API und CLI bleiben kompatibel |

Die Rückgabe ist ein JSON-kompatibler Python-Wert aus dict, list, str, int, float, bool und None. Nicht-endliche Zahlen sind für portables JSON unzulässig. Bestehende Namenskonventionen vor der Implementierung prüfen. Fehlerklassen sollen SyntaxError-kompatibel sein und stabile Felder für Code, Zeile und Spalte anbieten. Für FJScript muss zuerst geklärt werden, welche Diagnosen die JavaScript-Version bereits garantiert. Fehlende Positionsdaten bei Bedarf in beiden Frontends ergänzen.

CLI-Vorschlag nach Prüfung der vorhandenen Optionen

```bash
python -m fjson.fjscript --file demo.fjs
python -m fjson.fjscript --run --file demo.fjs
python -m fjson.fjr --file demo.fjr
python -m fjson.fjr --run --file demo.fjr
```

Standardausgabe enthält maschinenlesbares JSON. Fehler gehen nach stderr mit Exitcode ungleich null. Ein optionaler Quelltext als Argument oder stdin wird nach Abgleich mit `fjson.fjnice` konsistent angeboten. Ausführung nutzt den bestehenden Interpreter mit dessen Limits. Die Python-API soll auch in Jupyter direkt importierbar sein.

## 4. Meilensteine

### P00 – Bestand und Vertrag

1. Aktuellen Main-Commit und vorhandene Compiler, Grammatikdokumente, Tests und CI erfassen.
2. Unterstützte und abgelehnte Konstrukte je Sprache tabellieren. Unterschiede zwischen Dokumentation und Implementierung festhalten.
3. Gemeinsames Fixture-Format mit `source`, `ast`, optional `expected` oder `error` festlegen. JSON-Objektreihenfolge bei Bindungen erhalten.
4. Eine Referenzrevision dokumentieren. Fixtures aus der JavaScript-Implementierung gewinnen und anhand gezielter Semantiktests prüfen.

Abnahme – Umfangsmatrix, Referenzrevision und Fixture-Schema sind dokumentiert. Bestehende Tests laufen mit protokolliertem Ergebnis.

### P01 – FJScript: Lexer und Ausdrücke

1. Tokenisierung für Zahlen, Strings, Bezeichner, Kommentare und Operatoren portieren.
2. Präzedenz, Klammern, Aufrufe, Arrays, Objekte, Indexzugriff, Eigenschaften, Lambda und bedingte Ausdrücke gemäß Referenz implementieren.
3. Sprachregeln für Operatoren und Literalwerte explizit abbilden. Insbesondere boolesche Werte, Zeichenketten mit Escape-Sequenzen und numerische Grenzen prüfen.
4. Syntaxfehler mit nachvollziehbarer Position melden. Grenzen gegen übermäßige Eingabegröße und Verschachtelung definieren.

Abnahme – Gemeinsame Ausdrucksfixtures ergeben strukturell identische ASTs. Ungültige Eingaben werden kontrolliert abgewiesen.

### P02 – FJScript: Bindungen und Kontrolle

1. `const`, `let`, Zuweisungen und lexikalische Sichtbarkeit portieren.
2. Funktionen, Rekursion und Rückgaben entsprechend dem tatsächlich unterstützten Umfang abbilden.
3. `if/else`, `while`, `for...of` und `for...in` in Core-Formen übersetzen. `of` iteriert Werte, `in` verwendet Schlüssel über `@keys`.
4. Schleifenzustand, verschachtelte Schleifen, `break` und `continue` mit den vorhandenen Regeln übernehmen. Nicht unterstützte Kontrollflüsse explizit ablehnen.
5. Tests für Shadowing, doppelte Deklarationen, Zuweisungen an Konstanten und Zustand nach Schleifen ergänzen.

Abnahme – Die unterstützten FJScript-Referenztests laufen in Python. Ergebnisparität wird zusätzlich mit dem Python- und JavaScript-Interpreter geprüft.

### P03 – fjR: skalare Basis

1. Token mit Quellpositionen, R-Präzedenz und Assoziativität portieren.
2. Zahlen, Strings, TRUE/FALSE/NULL, Vergleiche und erlaubte skalare Funktionen übernehmen.
3. Typprüfung und sichere Übersetzung von Strings über `@quote` erhalten.
4. Quelltext-, Token-, Tiefen- und AST-Limits aus dem Referenzvertrag übernehmen. Für UTF-16-Längen und Spalten Unterschiede zur Python-Unicode-Darstellung berücksichtigen.
5. Sonderoperatoren nur gemäß freigegebenem Umfang übersetzen. Abweichende R-Semantik wie Rundung oder Ganzzahldivision durch Tests absichern.

Abnahme – `tests/fjr_r01.json` und ergänzende Fehler- und Grenztests bestehen in beiden Implementierungen.

### P04 – fjR: Bindungen und Kontrolle

1. Den freigegebenen Stand für Zuweisung, Funktionen, lexikalische Bindungen und Rekursion portieren.
2. Kontrollflusskarten einzeln übernehmen, sobald ihre JavaScript-Referenz verfügbar ist. Dazu gehören die jeweils unterstützten Formen von `if`, `while`, `for`, `break`, `next` und `return`.
3. Namensauflösung, generierte Bezeichner und Reihenfolge der Argumentauswertung identisch halten.
4. Benutzerdefinierte Infixe und benannte Argumente nur entsprechend dem dokumentierten Vertrag unterstützen.
5. Nicht unterstützte R-Umgebungssemantik, verzögerte Argumente und nicht implementierte Vektorfunktionen mit klaren Diagnosen ablehnen.

Abnahme – Jede übernommene Referenzkarte besitzt positive und negative Paritätstests. Es gibt keine stillschweigende Übersetzung nicht unterstützter Konstrukte.

### P05 – CLI und Paketierung

1. Modul-CLIs und einheitliche Ausgabe für Übersetzung und optionale Ausführung ergänzen.
2. Bestehende FJ@nice- und JSON-CLI auf Rückwärtskompatibilität prüfen.
3. Wheel und sdist bauen und in einer frischen virtuellen Umgebung installieren.
4. Import und CLI mit Python 3.10 sowie einer aktuellen unterstützten Python-Version ohne Node und R testen.
5. Beispiele für API, CLI und Notebook dokumentieren. Optional separate Konsolenbefehle nur bei erkennbarem Nutzen ergänzen.

Abnahme – Installiertes Paket übersetzt und ausführt die Beispiele ohne Repository-Checkout. Fehlerfälle liefern erwartete Exitcodes.

### P06 – CI, Dokumentation und Freigabe

1. Gemeinsame Fixtures in Python und JavaScript ausführen. ASTs strukturell vergleichen, wobei Zahlenrepräsentation und Objektordnung nach dokumentierten Regeln behandelt werden.
2. Für semantische Tests beide Interpreter mit denselben Ressourcenlimits und Eingaben verwenden. Erwartungswerte separat prüfen.
3. Fuzzing mit begrenzten, reproduzierbaren Eingaben sowie Regressionen für gefundene Fehler ergänzen.
4. README, PYPI.md, Sprachverträge und Release-Hinweise aktualisieren. Unterstützte Teilmengen und bekannte Unterschiede auflisten.
5. Bei Änderungen an Studio den About-Bereich prüfen, das Standalone-Bundle nach Projektworkflow bauen und die vorgeschriebenen Studio-Tests ausführen.
6. Paketversion für die Veröffentlichung separat festlegen. Core 0.3 bleibt unverändert.

Abnahme – CI ist grün, installierte Distribution getestet und Umfang dokumentiert. Veröffentlichung und Merge erfolgen nach den üblichen Freigaben.

## 5. Prüfstrategie

| Ebene | Prüfung |
| --- | --- |
| Lexer | Tokenwerte, Positionen, Kommentare, ungültige Zeichen |
| Parser | Präzedenz, Assoziativität, Klammerung, Fehler |
| Compiler | Strukturelle AST-Parität mit Referenzfixtures |
| Laufzeit | Erwartete Werte und Fehler in beiden Interpretern |
| Sicherheit | Keine Host-Ausführung, Limits, keine neuen Fähigkeiten |
| Distribution | Wheel/sdist, isolierte Installation, CLI und Import |

AST-Parität allein beweist keine korrekte Sprachsemantik. Daher Referenzbeispiele und unabhängige Erwartungswerte ergänzen. Bei absichtlich unterschiedlicher AST-Form zunächst den Grund dokumentieren und semantische Gleichheit separat nachweisen.

## 6. Reihenfolge und Fortschritt

P00 → P01 → P02 → P03 → P04 → P05 → P06.

P03 kann nach P00 parallel zu FJScript vorbereitet werden. P04 folgt dem jeweils stabilen fjR-Referenzstand. Für jede Karte im zugehörigen PR Referenzcommit, geänderte Dateien, Testbefehle, Ergebnisse, offene Punkte und nächste Karte festhalten.

| Karte | Status |
| --- | --- |
| P00 | Offen |
| P01 | Offen |
| P02 | Offen |
| P03 | Offen |
| P04 | Offen |
| P05 | Offen |
| P06 | Offen |

## 7. Risiken

- Sprachumfang verändert sich während der Portierung. Referenzrevisionen und gemeinsame Fixtures begrenzen Abweichungen.
- Python und JavaScript unterscheiden sich bei Zahlen, Wahrheitstests, Zeichenketten und Objektzugriff. Explizite Tests sichern die vereinbarte Semantik.
- Rekursive Schleifen können Interpreterlimits erreichen. Tests mit kleinen und großen Eingaben erfassen das Verhalten, ohne Limits stillschweigend zu erhöhen.
- Änderungen an Core oder Host-Rechten sind für diese Portierung nicht erforderlich. Falls eine echte Lücke sichtbar wird, separat dokumentieren und entscheiden.
