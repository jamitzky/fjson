import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ResourceLimitError } from '../../js/fjson.mjs';
import { run } from './runtime.mjs';

const lines = [];
assert.equal(run(readFileSync(new URL('./song.fjnice', import.meta.url), 'utf8'),
  line => lines.push(line)), -1);
assert.equal(lines.length, 200);
for (let n = 99; n >= 0; --n) {
  const count = k => k === 0 ? 'no more bottles' : k === 1 ? '1 bottle' : k + ' bottles';
  const i = 2 * (99 - n);
  assert.equal(lines[i].toLowerCase(), count(n) + ' of beer on the wall, ' + count(n) + ' of beer.');
  assert.ok(lines[i+1].endsWith(count(n ? n-1 : 99) + ' of beer on the wall.'));
}
assert.equal(run('iterate@dom(x -> false, x -> 1/0, 7)'), 7);
assert.equal(run('iterate@dom(x -> x<5000, x -> x+1, 0)', undefined, {maxDepth: 32}), 5000);
assert.throws(() => run('iterate@dom(x -> true, x -> x, 0)', undefined,
  {maxSteps: 100}), ResourceLimitError);
