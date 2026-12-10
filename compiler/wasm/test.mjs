import assert from 'node:assert/strict';
import {Interpreter} from '../../js/fjson.mjs';
import {translateNice} from '../../studio/fjnice.mjs';
import {compileWasm,instantiateWasm,runWasmExpression,WasmUnsupported} from './compiler.mjs';
const vm=new Interpreter(),original=new Map(vm.global.values);
const run=s=>runWasmExpression(translateNice(s),vm,original);
for(const s of ['2+3*4','let({x:=2,y:=x+3},x*y)','if(2<3,42,1/0)','if(2>3,1/0,42)','2<3','sqrt(144)','min(-2,3)','max(-2,3)','floor(-2.2)','ceil(-2.2)','abs(-2)','let({x:=2},let({x:=x+1},x*x))']){
 const ast=translateNice(s),r=run(s);assert.equal(r.backend,'wasm',s);assert.equal(r.value,vm.eval(ast),s);assert(WebAssembly.validate(r.compiled.binary));
}
const fn=instantiateWasm(compileWasm(translateNice('(x,y) -> x*x+y*y')));
assert.equal(fn.run(3,4),25);assert.throws(()=>fn.run(3));assert.throws(()=>fn.run('3',4));
for(let i=-30;i<=30;i++)for(let j=-10;j<=10;j++)assert.equal(fn.run(i,j),i*i+j*j);
assert.throws(()=>run('1/0'),/safe range/);
assert.throws(()=>run('sqrt(-1)'),/safe range/);
assert.throws(()=>run('(9007199254740991+1)-1'),/safe range/);
assert.equal(run('map(x -> x*x,range(5))').backend,'interpreter');
assert.equal(run('let({plus:=min},2+3)').value,2);
assert.equal(run('let({plus:=min},2+3)').backend,'interpreter');
vm.eval({'@plus':'@min'});assert.equal(run('2+3').value,2);assert.equal(run('2+3').backend,'interpreter');
assert.throws(()=>compileWasm(['@pow',2,3]),WasmUnsupported);
assert.throws(()=>compileWasm(['@function',['@if'],1]),WasmUnsupported);
const limited=new Interpreter({maxSteps:2});assert.throws(()=>runWasmExpression(['@plus',1,2],limited,new Map(limited.global.values)),/step limit/);
console.log('WASM: scalar arithmetic, lexical locals, lazy branches, binary validation, 1281 function calls, errors, resource limits and fallback passed');
