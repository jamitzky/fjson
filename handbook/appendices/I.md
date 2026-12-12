# I. Python- und JavaScript-API

[← Inhaltsverzeichnis](../README.md)

## Python

```python
from fjson import Interpreter
vm = Interpreter(max_steps=100000)
assert vm(["@plus", 20, 22]) == 42
```

## JavaScript

```js
import { Interpreter } from './js/fjson.mjs';
const vm = new Interpreter({maxSteps:100000});
console.log(vm.eval(['@plus',20,22]));
```

run nimmt in JavaScript JSON-Text entgegen; eval nimmt bereits konstruierte Werte. Python akzeptiert ASTs über den Interpreter-Aufruf. Beide Instanzen speichern globale Bindungen. TypeScript-Deklarationen beschreiben die JS-API, sind keine zweite Runtime. ModuleLoader lädt explizit bereitgestellte JSONL-Quellen.

[Python-Dokumentation](../../README.md) · [JS-API](../../js/README.md) · [TypeScript-Deklarationen](../../js/fjson.d.mts). Die Host-Snippets sind Einbettungsanleitungen, keine neuen Handbook-Fixtures.
