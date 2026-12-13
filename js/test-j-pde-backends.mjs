import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interpreter} from './fjson.mjs';
import {ModuleLoader} from './modules.mjs';
import {compileWasm,instantiateWasm} from '../compiler/wasm/compiler.mjs';

const A=(op,...args)=>['@'+op,...args];
const plus=(...xs)=>xs.slice(1).reduce((a,b)=>A('plus',a,b),xs[0]);
const minus=(a,b)=>A('minus',a,b);
const times=(...xs)=>xs.slice(1).reduce((a,b)=>A('times',a,b),xs[0]);
const divide=(a,b)=>A('divide',a,b);
const names=['@u','@um','@up','@umm','@upp','@dx','@dt','@nu','@speed','@alpha','@beta'];
function point(kind){
 const [u,um,up,umm,upp,dx,dt,nu,speed,alpha,beta]=names;
 const lap=divide(minus(plus(up,um),times(2,u)),times(dx,dx));
 const ux=divide(minus(up,um),times(2,dx));
 if(kind==='diffusion')return plus(u,times(dt,nu,lap));
 if(kind==='burgers')return plus(minus(u,times(dt,alpha,u,ux)),times(dt,nu,lap));
 const uxxx=divide(plus(minus(upp,times(2,up)),minus(times(2,um),umm)),times(2,dx,dx,dx));
 return minus(u,times(dt,plus(times(speed,ux),times(alpha,u,ux),times(beta,uxxx))));
}
function jStep(kind,n){
 const at=k=>A('get','@grid',A('mod',plus('@i',n+k),n));
 return ['@map',['@function',['@i'],['@let',{'@u':at(0),'@um':at(-1),'@up':at(1),'@umm':at(-2),'@upp':at(2)},point(kind)]],['@range','@n']];
}
const jSource=readFileSync(new URL('../modules/j.fjsonl',import.meta.url),'utf8');
const maxError=(a,b)=>Math.max(0,...a.map((v,i)=>Math.abs(v-b[i])));

test('1D diffusion, Burgers and KdV J expressions match scalar WASM over multiple steps',()=>{
 for(const kind of ['diffusion','burgers','kdv'])for(const n of [16,31,64]){
  const p={n,steps:6,dx:2*Math.PI/n,dt:kind==='kdv'?.00001:.0002,nu:.08,speed:1,alpha:kind==='burgers'?0.8:.35,beta:.01};
  let u=Array.from({length:n},(_,i)=>kind==='diffusion'?Math.sin(2*Math.PI*i/n):kind==='burgers'?1+.5*Math.sin(2*Math.PI*i/n):.3*Math.cos(2*Math.PI*i/n));
  const vm=new Interpreter({maxSteps:2_000_000,maxDepth:128});new ModuleLoader(vm,{j:jSource}).load('["@import","j"]');
  const wasm=instantiateWasm(compileWasm(['@function',names,point(kind)],{simd:true}));
  for(let step=0;step<p.steps;step++){
   vm.eval({'@grid':['@quote',u],'@n':n,'@dx':p.dx,'@dt':p.dt,'@nu':p.nu,'@speed':p.speed,'@alpha':p.alpha,'@beta':p.beta});
   const j=vm.eval(jStep(kind,n));
   const w=u.map((_,i)=>wasm.run(u[i],u[(i+n-1)%n],u[(i+1)%n],u[(i+n-2)%n],u[(i+2)%n],p.dx,p.dt,p.nu,p.speed,p.alpha,p.beta));
   assert.ok(maxError(j,w)<1e-12,[kind,n,step,maxError(j,w)]);
   assert.ok(j.every(Number.isFinite),[kind,n,step]);u=w;
  }
 }
});
