import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter, parseJson } from './fjson.mjs';
const cases = JSON.parse(readFileSync(new URL('../tests/fjr_design.json', import.meta.url), 'utf8'));
for (const c of cases) {
  const ast = parseJson(JSON.stringify(c.ast));
  assert.deepEqual(new Interpreter().eval(ast), c.expected, c.source);
}
console.log(cases.length + ' hand-written fjR design AST fixtures passed (not compiler output)');
