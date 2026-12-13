import test from 'node:test';
import assert from 'node:assert/strict';
import { createJArrayExecutor } from '../compiler/wasm/j-auto.mjs';
import { diffusionInitial } from '../benchmarks/diffusion-2d.mjs';

const heat = (grid,w,h,alpha=.1,mode='periodic',fill=0) =>
 ['@heatStep2d@j',['@quote',grid],w,h,alpha,mode,fill];
const err=(a,b)=>a.reduce((m,x,i)=>Math.max(m,Math.abs(x-b[i])),0);
test('auto selects WASM for literal FJSON/J heat step and preserves interpreter semantics',()=>{
 const executor=createJArrayExecutor({minCells:0});
 for(const [w,h] of [[3,3],[4,3],[8,8],[12,7]]){
  const grid=Array.from({length:w*h},(_,i)=>1+.1*Math.sin(i/4)+.01*i);
  for(const mode of ['periodic','dirichlet']){
   const ast=heat(grid,w,h,.1,mode,mode==='periodic'?0:-1);
   const accelerated=executor.execute(ast);
   const baseline=executor.execute(ast,{backend:'interpreter'});
   assert.equal(accelerated.backend,w>=4?'wasm-f64-simd':'wasm-f64-scalar');
   assert.equal(baseline.backend,'interpreter');
   assert.ok(err(accelerated.value,baseline.value)<1e-12,[w,h,mode]);
  }
 }
});
test('auto threshold falls back, cache reuses compiled module and distinguishes boundaries',()=>{
 const exe=createJArrayExecutor({minCells:100,cacheSize:2});
 const tiny=heat(diffusionInitial(3),3,3);
 assert.equal(exe.execute(tiny).backend,'interpreter');
 const big=heat(diffusionInitial(12),12,12);
 const first=exe.execute(big),second=exe.execute(big);
 assert.equal(first.backend,'wasm-f64-simd');
 assert.equal(first.cacheHit,false);
 assert.equal(second.cacheHit,true);
 assert.equal(exe.getStats().compilations,1);
 assert.equal(exe.getStats().cacheEntries,1);
 const other=exe.execute(heat(diffusionInitial(12),12,12,.1,'dirichlet',1));
 assert.equal(other.cacheHit,false);
 assert.equal(exe.getStats().cacheEntries,2);
 exe.clearCache();assert.equal(exe.getStats().cacheEntries,0);
});
test('unsafe expressions and dynamic shadowing never compile; invalid forced WASM is rejected',()=>{
 const exe=createJArrayExecutor({minCells:0});
 const unsupported=['@plus',2,3];
 assert.equal(exe.execute(unsupported).backend,'interpreter');
 assert.equal(exe.execute(unsupported).value,5);
 assert.throws(()=>exe.execute(unsupported,{backend:'wasm'}),/Unsupported/);
 const ast=heat(Array(9).fill(1),3,3);
 const shadow=['@let',{'@heatStep2d@j':['@function',['@x','@w','@h','@a','@b','@v'],42]},ast];
 assert.equal(exe.execute(shadow).value,42);
 assert.equal(exe.execute(shadow).backend,'interpreter');
 assert.throws(()=>exe.execute(shadow,{backend:'wasm'}),/Unsupported/);
 const nonliteral=['@heatStep2d@j',['@map',['@function',['@i'],1],['@range',9]],3,3,.1,'periodic',0];
 assert.equal(exe.execute(nonliteral).backend,'interpreter');
 assert.deepEqual(exe.execute(nonliteral).value,Array(9).fill(1));
});
test('invalid inputs never quietly switch to a different numerical algorithm',()=>{
 const exe=createJArrayExecutor({minCells:0});
 assert.throws(()=>exe.execute(heat(Array(9).fill(1),3,3,.3),{backend:'wasm'}),/Unsupported/);
 assert.throws(()=>createJArrayExecutor({cacheSize:0}),/Invalid/);
 assert.throws(()=>exe.execute([], {backend:'gpu'}),/backend/);
});
