import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter } from './fjson.mjs';
import { ModuleLoader } from './modules.mjs';
import { specializeJWasm, runSpecializedJWasm } from '../compiler/wasm/j-specialize.mjs';

const jSource=readFileSync(new URL('../modules/j.fjsonl',import.meta.url),'utf8');
const evaluate=ast=>{
 const vm=new Interpreter({maxSteps:300000});
 new ModuleLoader(vm,{j:jSource}).load('["@import","j"]');
 return vm.eval(ast);
};
const square=['@function',['@x'],['@plus',['@times','@x','@x'],1]];
test('J each specializes into SIMD-capable FJSON map',()=>{
 const ast=[['@each@j',square],['@range',64]];
 const plan=specializeJWasm(ast);
 assert.equal(plan.lowered[0],'@map');
 assert.ok(plan.optimizations.some(o=>o.kind==='J array specialization'));
 assert.deepEqual(runSpecializedJWasm(ast).value,evaluate(ast));
});
test('rankApply scalar cells can use numeric WASM map',()=>{
 const ast=['@rankApply@j',square,0,['@range',32]];
 assert.deepEqual(runSpecializedJWasm(ast).value,evaluate(ast));
});
test('non-numeric, higher-rank or unsupported operators are rejected',()=>{
 assert.throws(()=>specializeJWasm(['@outer@j','@times',[1,2],[3,4]]));
 assert.throws(()=>specializeJWasm(['@rankApply@j',square,1,['@range',10]]));
 assert.throws(()=>specializeJWasm([['@each@j',['@function',['@x'],'hello']],['@range',10]]));
});
