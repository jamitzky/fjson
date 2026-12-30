import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { translateNice } from '../studio/fjnice.mjs';
import { Interpreter } from './fjson.mjs';
import { ModuleLoader } from './modules.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const blocks = [...read('../docs/j-four-notations.md').matchAll(/```fjnice\n([\s\S]*?)```/g)];
const expected = [5, 5, 7, 3, 3, 3, 5, 5, 5, 5, 35, 15, 25,
  [[1,4],[2,5],[3,6]], [4,3,2,1], [1,4,9]];
assert.equal(blocks.length, expected.length);
for (const [i, block] of blocks.entries()) {
  test('J notation example ' + (i + 1), () => {
    const vm = new Interpreter();
    new ModuleLoader(vm, {j: read('../modules/j.fjsonl')}).load('["@import","j"]');
    assert.deepEqual(vm.eval(translateNice(block[1])), expected[i]);
  });
}
