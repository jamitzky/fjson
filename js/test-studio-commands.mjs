import assert from 'node:assert/strict';
import { createStudioCommandRegistry } from '../studio/commands.mjs';

const commands = createStudioCommandRegistry();
assert(Object.isFrozen(commands));
const calls=[];
function target() {
  const events=new Map();
  return {
    addEventListener(type,fn) {
      assert.equal(type,'click');
      assert(!events.has(type), 'one click binding per command target');
      events.set(type,fn);
    },
    click(){const callback=events.get('click');assert(callback);callback();}
  };
}
const run=target(),format=target();
commands.register('run',()=>calls.push('run'),{before:()=>calls.push('close menu')});
commands.register('format-nice',()=>calls.push('format'));
assert.deepEqual(commands.list(),['run','format-nice']);
assert.equal(commands.bindClick('run',run),true);
assert.equal(commands.bindClick('format-nice',format),true);

run.click();
format.click();
assert.deepEqual(calls,['close menu','run','format']);
assert.throws(()=>commands.register('run',()=>{}),/Duplicate/);
assert.throws(()=>commands.register('__proto__',()=>{}),TypeError);
assert.throws(()=>commands.register('bad.command',()=>{}),TypeError);
assert.throws(()=>commands.register('bad',null),TypeError);
assert.throws(()=>commands.register('bad',()=>{}, {before:42}),TypeError);
assert.throws(()=>commands.bindClick('missing',run),RangeError);
assert.throws(()=>commands.bindClick('run',{}),TypeError);
assert.equal(commands.bindClick('run',null),false);
assert.equal(typeof commands.execute,'undefined');
assert.equal(typeof globalThis.studioCommands,'undefined');
console.log('S3a trusted Studio commands: registration, binding, isolation and validation passed');
