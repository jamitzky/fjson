# J. Fehlertypen und Sicherheitsmodell

[← Inhaltsverzeichnis](../README.md)

## Fehlerhierarchie

- FjsonError: gemeinsame Fehlerbasis.
- EvaluationError: gewöhnliche Auswertungsfehler.
- ResolutionError: unbekannte oder nicht initialisierte Referenz.
- ArityError: falsche Argumentzahl.
- ResourceLimitError: Ressourcenlimit; nicht durch try abfangbar.
- SecurityError: verweigerte Host-Operation in Python; nicht durch try abfangbar.

## Python-Host-Policy

READ, WRITE, EXEC und NETWORK sind unabhängige Effekte. Eine Operation benötigt alle deklarierten Effekte und den passenden Grant. Scoped Adapter benötigen CapabilityGrant mit passendem Scope; ein String-Grant genügt nicht. Externe Effekte werden nicht zurückgerollt. Host-Adapter ersetzen keine Betriebssystem-Sandbox.

[SECURITY.md](../../SECURITY.md) · [Teil XII](../12-security/README.md).
