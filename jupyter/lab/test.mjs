import assert from 'node:assert/strict';
import { transform, syntaxTree } from './tools.mjs';
import { translateNice } from '../../studio/fjnice.mjs';

for (const source of ['x := 2 × 4', 'square := x -> x*x', 'map(square, range(10))', 'fold1(plus, ys)']) {
  const ast = translateNice(source);
  const json = transform(source, true, true);
  assert.deepEqual(syntaxTree(source, true), ast);
  assert.equal(JSON.stringify(syntaxTree(json, false)), JSON.stringify(ast));
  assert.deepEqual(JSON.parse(json), ast);
  assert.deepEqual(translateNice(transform(json, false, true)), ast);
  assert.deepEqual(translateNice(transform(source, true, false)), ast);
  assert.deepEqual(JSON.parse(transform(json, false, false)), ast);
}
assert.throws(() => transform('{"x":1,"x":2}', false, true));
assert.throws(() => transform('2 +', true, true));
