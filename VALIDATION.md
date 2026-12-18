# Eingabevalidierung

FJSON Core bleibt 0.3. Die optionalen Prüfer führen keinen Quelltext aus und vergeben keine Rechte.

## Zwei Prüfungen

- `validate_program` / `validateProgram` prüfen FJSON-Formen, bekannte Argumentzahlen und ausgewählte literale Argumenttypen anhand der Function Registry. Bindungen und einfache Funktionswerte werden berücksichtigt. Unbekannte oder dynamische Aufrufe ergeben Warnungen.
- `validate_data` / `validateData` prüfen JSON-Daten gegen den unten beschriebenen Teil von JSON Schema 2020-12. Daten können dabei beliebige Strings enthalten, auch solche mit `@`.

Der Status ist `valid`, `invalid` oder `undetermined`. Diagnosen enthalten `code`, `severity`, `instancePath` als JSON Pointer und `message`. `valid` bezeichnet den Umfang der ausgeführten Prüfung. Der Prüfer untersucht auch nicht gewählte Zweige und kann deshalb Fehler melden, die eine konkrete Ausführung nicht erreicht. Bei unbekannten Namen kann die Sitzung zusätzliche Bindungen besitzen. Diese lassen sich über `bindings` angeben. Laufzeitprüfungen bleiben erforderlich.

## Python

```python
from fjson.validation import validate_source, validate_program, validate_data

assert validate_source('["@plus", 20, 22]')["status"] == "valid"
assert validate_data({"n": 3}, {
    "type": "object",
    "properties": {"n": {"type": "integer", "minimum": 0}},
    "required": ["n"],
    "additionalProperties": False,
})["status"] == "valid"
```

```sh
python -m fjson examples/inc.json --check
python -m fjson input.json --schema schemas/example-input.schema.json
python -m fjson examples/inc.json --check --strict
```

Der Prüfmodus führt das Programm nicht aus. Exitcode 1 bedeutet einen Fehler. Mit `--strict` gelten auch ungeklärte Prüfungen als Fehler. Ohne Prüfoption bleibt das bisherige Ausführungsverhalten erhalten.

## JavaScript

```js
import {validateSource, validateProgram, validateData} from './js/validation.mjs';
console.log(validateSource('["@plus", 20, 22]'));
console.log(validateData([1, 2], {type:'array', items:{type:'number'}}));
```

Beide Implementierungen begrenzen Tiefe und Anzahl geprüfter Werte. Textparser lehnen doppelte Objektschlüssel ab. Bei bereits geparsten Werten lässt sich die ursprüngliche Schreibweise nicht rekonstruieren. JavaScript und Python haben unterschiedliche Zahlenbereiche.

## Unterstützter Schemaumfang

Unterstützt werden boolesche Schemas, `type`, `enum`, `const`, Zahlengrenzen, Längen- und Größenlimits, `items`, `prefixItems`, `properties`, `required`, `additionalProperties`, `allOf`, `anyOf`, `oneOf`, `not`, `$defs` und lokale JSON-Pointer-`$ref`. `title`, `description`, ein root-`$id` und der 2020-12-`$schema`-Bezeichner sind zulässig. Externe Referenzen und unbekannte Keywords werden abgelehnt. Insbesondere fehlen derzeit `pattern`, `format`, `contains` und `unevaluatedProperties`. Für vollständige 2020-12-Konformität ist ein vollständiger externer Validator erforderlich.

`schemas/fjson-program.schema.json` beschreibt die strukturelle Form der Kernsyntax. Namen, Bindungen und Typen werden zusätzlich durch den FJSON-Prüfer behandelt. `schemas/example-input.schema.json` zeigt Nutzdaten und `schemas/agent-proposal.schema.json` einen beispielhaften Vorschlagsumschlag.

## Studio und Agenten

Unter **Misc → Validation** prüft „Check active tab“ den aktiven Tab. Für Daten wird das eingegebene Schema verwendet. „Attach schema“ bindet ein erfolgreich geprüftes Schema für die aktuelle Sitzung an den Daten-Tab. Bei Run und beim erneuten Binden der Daten wird es erneut geprüft. „Detach“ entfernt die Zuordnung. Schemas werden derzeit nicht mit Dateien oder Session-Recovery gespeichert.

Die Option „Check program structure before Run“ aktiviert die Vorprüfung für Programme. Sie blockiert bei Fehlern. Warnungen bleiben im manuellen Prüfbericht sichtbar. Die normalen Laufzeitprüfungen gelten weiterhin.

Der Studio-Agent prüft die Argumente seiner Tools gegen die vorhandenen Tool-Schemas. Ressourcenfreigaben, Scope-Prüfungen und Limits bleiben beim jeweiligen Host. Auch ein gültiger Vorschlag erteilt keine Berechtigung. Ein fj@lean-Nachweis wäre ein separater Schritt.

## Tests

```sh
python -m unittest discover -s tests -p test_validation.py
node js/test-validation.mjs
node web/build-standalone.mjs
node js/test-pages.mjs
```

Gemeinsame Fälle stehen in `tests/validation_cases.json`. Für echte Browserprüfungen ist zusätzlich der Chromium-Test `web/test-offline.py` vorgesehen.
