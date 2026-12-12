import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interpreter} from './fjson.mjs';
import {ModuleLoader} from './modules.mjs';
import {tensorFromNested,tensorTranspose} from '../compiler/array/tensor-ir.mjs';
import {stencilPlan2d,stencilLaplacian2d,heatStep2d} from '../compiler/array/stencil.mjs';
import {diffusionJs} from '../benchmarks/diffusion-2d.mjs';

const jSource=readFileSync(new URL('../modules/j.fjsonl',import.meta.url),'utf8');
const run=(name,grid,w,h,mode,fill=0,alpha=.1)=>{
 const vm=new Interpreter({maxSteps:1_000_000,maxDepth:100});
 new ModuleLoader(vm,{j:jSource}).load('["@import","j"]');
 return vm.eval(['@'+name+'@j',['@quote',grid],w,h,...(name==='heatStep2d'?[alpha]:[]),mode,fill]);
};
test('FJSON/J 2D stencil agrees with typed tensor IR for periodic and Dirichlet boundaries',()=>{
 for(const [w,h] of [[3,3],[4,3],[5,4]]){
  const grid=Array.from({length:w*h},(_,i)=>Math.sin(i*.25)+i*.1);
  const t=tensorFromNested(Array.from({length:h},(_,y)=>grid.slice(y*w,(y+1)*w)));
  for(const mode of ['periodic','dirichlet']){
   const got=run('stencil2d',grid,w,h,mode,-1.5);
   const ref=Array.from(stencilLaplacian2d(t,{boundary:mode,value:-1.5}).data);
   assert.equal(got.length,grid.length);
   for(let i=0;i<got.length;i++)assert.ok(Math.abs(got[i]-ref[i])<1e-12,[w,h,mode,i,got[i],ref[i]].join(':'));
   const next=run('heatStep2d',grid,w,h,mode,-1.5,.1);
   const expected=heatStep2d(t,.1,{boundary:mode,value:-1.5}).data;
   for(let i=0;i<next.length;i++)assert.ok(Math.abs(next[i]-expected[i])<1e-12);
  }
  if(w===h){
   const next=run('heatStep2d',grid,w,h,'periodic');
   const expected=diffusionJs(grid,w,.1);
   assert.deepEqual(next,expected);
  }
 }
});
test('Periodic stencil preserves the sum, Dirichlet stencil respects fixed exterior values',()=>{
 const grid=[1,2,3,4,5,6,7,8,9];
 const lap=run('stencil2d',grid,3,3,'periodic');
 assert.deepEqual(lap,[12,9,6,3,0,-3,-6,-9,-12]);
 assert.ok(Math.abs(lap.reduce((a,b)=>a+b,0))<1e-12);
 assert.equal(run('stencil2d',grid,3,3,'dirichlet')[0],2);
 const t=tensorFromNested([[1,2,3],[4,5,6],[7,8,9]]);
 const plan=stencilPlan2d(t);
 assert.deepEqual(plan.halo,{top:1,bottom:1,left:1,right:1});
 assert.equal(plan.parallelism,'independent-cells-with-read-only-input');
});
test('Noncontiguous tensor views work and invalid boundary/alpha are rejected',()=>{
 const t=tensorTranspose(tensorFromNested([[1,2,3],[4,5,6],[7,8,9]]));
 const expected=stencilLaplacian2d(t);
 const original=Array.from(t.data);
 assert.equal(expected.size,9);
 assert.deepEqual(Array.from(t.data),original);
 assert.throws(()=>stencilPlan2d(t,{boundary:'unknown'}),/boundary/);
 assert.throws(()=>heatStep2d(t,.3),/alpha/);
 assert.throws(()=>stencilLaplacian2d(tensorFromNested([[1,2],[3,4]])),/2D f64/);
});
test('A complete standalone scientific algorithm is authored in FJSON/J',()=>{
 const source=readFileSync(new URL('../benchmarks/diffusion-j.fjsonl',import.meta.url),'utf8');
 const vm=new Interpreter({maxSteps:100000});
 const result=new ModuleLoader(vm,{j:jSource}).load(source);
 assert.deepEqual(result,diffusionJs([1,2,3,4,5,6,7,8,9],3,.1));
});
