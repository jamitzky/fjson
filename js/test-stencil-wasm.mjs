import test from 'node:test';
import assert from 'node:assert/strict';
import {Interpreter} from './fjson.mjs';
import {ModuleLoader} from './modules.mjs';
import {readFileSync} from 'node:fs';
import {tensorFromNested,tensorTranspose} from '../compiler/array/tensor-ir.mjs';
import {heatStep2d} from '../compiler/array/stencil.mjs';
import {compileHeatStencil2d} from '../compiler/wasm/stencil.mjs';

const jSource=readFileSync(new URL('../modules/j.fjsonl',import.meta.url),'utf8');
const maxError=(a,b)=>Math.max(0,...a.map((v,i)=>Math.abs(v-b[i])));
test('Shape-specialized WASM stencil computes all cells and agrees with FJSON/J',()=>{
 for(const [w,h] of [[3,3],[4,3],[3,5],[8,8],[12,7]]){
  const grid=Array.from({length:w*h},(_,i)=>1+0.15*Math.sin(i/4)+.02*i);
  const t=tensorFromNested(Array.from({length:h},(_,j)=>grid.slice(j*w,(j+1)*w)));
  for(const boundary of ['periodic','dirichlet']){
   const kernel=compileHeatStencil2d(w,h,{boundary});
   assert.equal(kernel.backend,'wasm-f64-scalar');
   assert.ok(kernel.binary.length<4096);
   const runner=kernel.instantiate();
   const value=boundary==='dirichlet'?-0.25:0;
   const wasm=Array.from(runner.run(t,0.1,{value}).data);
   const reference=Array.from(heatStep2d(t,0.1,{boundary,value}).data);
   assert.ok(maxError(wasm,reference)<1e-12,[w,h,boundary,maxError(wasm,reference)]);
   const vm=new Interpreter({maxSteps:1_000_000,maxDepth:100});
   new ModuleLoader(vm,{j:jSource}).load('["@import","j"]');
   const j=vm.eval(['@heatStep2d@j',['@quote',grid],w,h,0.1,boundary,value]);
   assert.ok(maxError(wasm,j)<1e-12,[w,h,boundary,'J mismatch']);
   const again=Array.from(runner.run(t,0.2,{value}).data);
   assert.ok(maxError(again,Array.from(heatStep2d(t,0.2,{boundary,value}).data))<1e-12);
   assert.ok(maxError(wasm,reference)<1e-12,'output aliasing across calls');
  }
 }
});
test('WASM stencil accepts noncontiguous transpose views and preserves the input',()=>{
 const t=tensorTranspose(tensorFromNested([[1,2,3,4],[5,6,7,8],[9,10,11,12]]));
 const before=Array.from(t.data);
 const output=compileHeatStencil2d(3,4).instantiate().run(t,.125);
 assert.ok(maxError(Array.from(output.data),Array.from(heatStep2d(t,.125).data))<1e-12);
 assert.deepEqual(Array.from(t.data),before);
});
test('WASM stencil rejects invalid shapes, input values, and boundaries',()=>{
 assert.throws(()=>compileHeatStencil2d(2,3),/3x3/);
 assert.throws(()=>compileHeatStencil2d(1001,1001),/million/);
 assert.throws(()=>compileHeatStencil2d(3,3,{boundary:'unknown'}),/boundary/);
 const runner=compileHeatStencil2d(3,3).instantiate();
 const a=tensorFromNested([[1,2,3],[4,5,6],[7,8,9]]);
 assert.throws(()=>runner.run(a,0),/alpha/);
 assert.throws(()=>runner.run(a,.3),/alpha/);
 assert.throws(()=>runner.run(tensorFromNested([[1,2,3,4],[5,6,7,8],[9,10,11,12]]),.1),/shape mismatch/);
});
test('SIMD pairs and scalar tails match scalar FP64 exactly over multiple steps',()=>{
 for(const w of [3,4,5,6,7,17,32,63,128]){
  const h=9;
  const input=tensorFromNested(Array.from({length:h},(_,y)=>
   Array.from({length:w},(_,x)=>Math.sin(x+y*w)*1e3/(x+1))));
  for(const boundary of ['periodic','dirichlet']){
   const scalar=compileHeatStencil2d(w,h,{boundary}).instantiate();
   const pairs=compileHeatStencil2d(w,h,{boundary,simd:true}).instantiate();
   assert.equal(pairs.backend,w===3?'wasm-f64-scalar':'wasm-f64-simd');
   let a=input,b=input;
   for(const alpha of [.25,.17,.01]){
    a=scalar.run(a,alpha,{value:-3.125});
    b=pairs.run(b,alpha,{value:-3.125});
    assert.deepEqual(b.data,a.data);
   }
  }
 }
});
test('WASM runs multiple steps with internal ping-pong buffers for scalar and SIMD kernels',()=>{
 for(const w of [3,4,5,8,17])for(const boundary of ['periodic','dirichlet']){
  const h=7,initial=tensorFromNested(Array.from({length:h},(_,y)=>
   Array.from({length:w},(_,x)=>Math.sin(x+y*w)+x*.1)));
  for(const simd of [false,true]){
   const runner=compileHeatStencil2d(w,h,{boundary,simd}).instantiate();
   for(const steps of [0,1,2,3,8]){
    let ref=initial;
    for(let i=0;i<steps;i++)ref=heatStep2d(ref,.125,{boundary,value:-.5});
    const before=Array.from(initial.data);
    const got=runner.runSteps(initial,.125,{steps,value:-.5});
    assert.deepEqual(got.data,ref.data,[w,boundary,simd,steps]);
    assert.deepEqual(Array.from(initial.data),before);
   }
  }
 }
});
test('WASM multi-step runner validates step counts and stencil parameters',()=>{
 const runner=compileHeatStencil2d(3,3).instantiate();
 const input=tensorFromNested([[1,2,3],[4,5,6],[7,8,9]]);
 for(const steps of [-1,1.5,1_000_001,Number.MAX_SAFE_INTEGER])
  assert.throws(()=>runner.runSteps(input,.1,{steps}),/steps/);
 assert.throws(()=>runner.runSteps(input,0,{steps:2}),/alpha/);
});
