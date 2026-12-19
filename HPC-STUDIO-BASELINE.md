# FJSON Studio – Ausgangsbestand für HPC und Erweiterungen

Stand 19. Dezember 2026. Referenz `37aa18101dbcd5471dda9e1b4c783f242122385f` auf `main`.

## Gemessene Dateigrößen

UTF-8-Bytes der im GitHub-Commit gespeicherten Dateien, keine komprimierten Downloadgrößen.

| Datei | Bytes |
| --- | ---: |
| web/index.html | 17406 |
| web/app.mjs | 192239 |
| web/build-standalone.mjs | 24330 |
| web/fjson-studio.html | 1797288 |
| web/app-worker.mjs | 5202 |
| studio/sqlite-resource.mjs | 5220 |
| studio/vendor/sqljs.mjs | 930207 |

Der eingecheckte Standalone enthält unter anderem den SQLite-Loader und eingebettete SQLite-Daten gemäß Builder. Die Größe des generierten Builds kann vom eingecheckten Artefakt abweichen. Vor Änderungen einen sauberen Build messen.

## Reproduzieren

Im Checkout des Referenzcommits die Dateigrößen mit `wc -c` prüfen. Anschließend den Standalone-Build und die in der CI definierten Tests ausführen. Startzeit unter gleichem Browserprofil mit deaktiviertem Netzwerk und mehreren Wiederholungen messen. Browser, Hardware und Cachezustand dokumentieren.

## Vorhandene Grenzen

- Der Standalone-Vertrag in `web/DESIGN-MANIFEST.md` verlangt eine einzelne Offline-HTML-Datei. Der modulare Build und die eingebetteten Module sind bereits vorhanden.
- `web/app-worker.mjs` begrenzt App-Zustand und UI-Bäume. Benutzer-Apps erlauben derzeit keine Berechtigungen.
- Workspace-Dateien nutzen bereits OPFS. Benutzerdateien bei der Erweiterungsmigration erhalten und exportierbar halten.
- Host-Ressourcen haben separate Grants und Ausführungsprüfungen. Ein Paketmanifest erteilt keine Rechte.

## Offene Messungen für M0

- Standalone frisch bauen und Größe sowie Startzeit protokollieren.
- Alle mitgelieferten Apps und ihre Abhängigkeiten inventarisieren.
- Offline-Chromium und modulare Tests im vollständigen Checkout ausführen.

Die Größen oben wurden aus den Dateien des referenzierten Commits ermittelt. Ein vollständiger Build und Browserlauf wurden für diesen Bestand noch nicht ausgeführt.
