import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateProgram,validateSource,validateData} from './validation.mjs';
const cases=JSON.parse(readFileSync(new URL('../tests/validation_cases.json',import.meta.url)));
for(const c of cases.programs){
  const r=validateProgram(c.value);
  assert.equal(r.status,c.status,JSON.stringify(c));
  assert.deepEqual(r.diagnostics.map(d=>d.code),c.codes,JSON.stringify(c));
}
for(const c of cases.data){
  const r=validateData(c.value,c.schema);
  assert.equal(r.status,c.status,JSON.stringify(c));
  assert.deepEqual(r.diagnostics.map(d=>d.code),c.codes,JSON.stringify(c));
}
assert.equal(validateSource('{"x":1,"x":2}').status,'invalid');
assert.equal(validateProgram(['@quote',NaN]).status,'invalid');
const cyclic=[];cyclic.push(cyclic);
assert.equal(validateProgram(cyclic).status,'invalid');
assert.equal(validateData(1,{$ref:'#'}).status,'invalid');
assert.equal(validateData({'a/b~':1},{properties:{'a/b~':{type:'string'}}}).diagnostics[0].instancePath,'/a~1b~0');
console.log('Shared validation fixtures passed');
