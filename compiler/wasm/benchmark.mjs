// Run: node compiler/wasm/benchmark.mjs [size] [repeats]
import {Interpreter} from '../../js/fjson.mjs';
import {compileWasm,instantiateWasm} from './compiler.mjs';
import assert from 'node:assert/strict';
const n=Number(process.argv[2]??100000),repeats=Number(process.argv[3]??15);
if(!Number.isSafeInteger(n)||n<2||n>1000000||!Number.isSafeInteger(repeats)||repeats<1||repeats>100)throw Error('invalid size/repeats');
const ast=['@map',['@function',['@x'],['@plus',['@times','@x','@x'],1]],['@range',n]];
const vm=new Interpreter({maxSteps:20*n+100});
const reference=vm.eval(ast);
function median(a){a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)];}
function time(fn){for(let i=0;i<3;i++)fn();const t=[];for(let i=0;i<repeats;i++){const start=performance.now();fn();t.push(performance.now()-start);}return median(t);}
const rows=[{backend:'Interpreter',compileMs:0,runAndCopyMs:time(()=>vm.eval(ast))}];
for(const simd of [false,true]){
 const t=performance.now(),c=compileWasm(ast,{simd}),fn=instantiateWasm(c),compileMs=performance.now()-t;
 assert.deepEqual(fn.run(),reference);
 // Raw module calls return only the output length. The difference to the
 // public run includes readback and JS array allocation, not just memcpy.
 const instance=new WebAssembly.Instance(fn.module,{});
 const kernelMs=time(()=>instance.exports.run());
 const runAndCopyMs=time(()=>fn.run());
 rows.push({backend:c.simd?'SIMD f64x2':'Scalar WASM',compileMs,kernelMs,runAndCopyMs,bytes:c.binary.length});
}
console.log(JSON.stringify({n,repeats,node:process.version,platform:process.platform,arch:process.arch,rows},null,2));
