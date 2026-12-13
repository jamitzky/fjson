// SPDX-License-Identifier: GPL-3.0-only
// Experimental shape-specializing executor for *literal* pure FJSON/J heat steps.
// This is an opt-in execution layer, NOT a change to the FJSON core interpreter.
import { Interpreter } from '../../js/fjson.mjs';
import { ModuleLoader } from '../../js/modules.mjs';
import { jModuleSource } from '../../web/j-library.mjs';
import { tensorFromNested } from '../array/tensor-ir.mjs';
import { compileHeatStencil2d } from './stencil.mjs';

const MAX_CELLS = 1_000_000;
const finite = n => typeof n === 'number' && Number.isFinite(n);
const now = () => performance.now();
const literal = expr => Array.isArray(expr) && expr.length === 2 && expr[0] === '@quote' && Array.isArray(expr[1]);

function matchLiteralHeat(ast) {
 if (!Array.isArray(ast) || ast.length !== 7 || ast[0] !== '@heatStep2d@j' || !literal(ast[1])) return null;
 const [, , width, height, alpha, boundary, value] = ast;
 if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 3 || height < 3 ||
     width * height > MAX_CELLS || !finite(alpha) || alpha <= 0 || alpha > .25 ||
     !['periodic', 'dirichlet'].includes(boundary) || !finite(value)) return null;
 const data = ast[1][1];
 if (data.length !== width * height || !data.every(finite)) return null;
 // Unlike arbitrary FJSON expressions, this narrow literal AST is free of
 // side effects, dynamic dependencies, shadowing and user-defined bindings.
 return { data, width, height, alpha, boundary, value, cells: data.length };
}

export function createJArrayExecutor({minCells=64, cacheSize=8, maxSteps=2_000_000}={}) {
 if (!Number.isSafeInteger(minCells) || minCells < 0 ||
     !Number.isSafeInteger(cacheSize) || cacheSize < 1 || cacheSize > 64 ||
     !Number.isSafeInteger(maxSteps) || maxSteps < 1) throw new TypeError('Invalid J dispatch options');
 const cache = new Map(), stats = {compilations:0, cacheHits:0};
 function interpreted(ast, reason) {
  // A fresh sealed-by-construction interpreter environment for every request.
  // Never reuse an environment that might have been modified by a previous program.
  const vm = new Interpreter({maxSteps});
  new ModuleLoader(vm,{j:jModuleSource}).load('["@import","j"]');
  const start = now(), value = vm.eval(ast);
  return {value,backend:'interpreter',reason,compileMs:0,runMs:now()-start,cacheHit:false};
 }
 function execute(ast,{backend='auto'}={}) {
  if (!['auto','interpreter','wasm'].includes(backend)) throw new TypeError('Invalid backend');
  if (backend==='interpreter') return interpreted(ast,'explicit interpreter selection');
  const matched=matchLiteralHeat(ast);
  if (!matched) {
   if (backend==='wasm') throw new TypeError('Unsupported FJSON/J expression for safe stencil specialization');
   return interpreted(ast,'nonliteral, non-stencil or unsupported numeric shape');
  }
  if (backend==='auto'&&matched.cells<minCells) return interpreted(ast,'small array below compilation threshold');
  if (typeof WebAssembly==='undefined') {
   if (backend==='wasm') throw new Error('WebAssembly unavailable');
   return interpreted(ast,'WebAssembly unavailable');
  }
  const {width,height,boundary,data,alpha,value}=matched, key=width+'x'+height+':'+boundary;
  let runner=cache.get(key),compileMs=0,cacheHit=!!runner;
  if (!runner) {
   const start=now();
   try {runner=compileHeatStencil2d(width,height,{boundary,simd:true}).instantiate();}
   catch (error) {
    // Invalid compiled programs are surfaced: do not mask compiler bugs.
    if (error instanceof WebAssembly.CompileError || error instanceof WebAssembly.LinkError) {
     if (backend==='wasm') throw error;
     return interpreted(ast,'WebAssembly feature unavailable: '+error.message);
    }
    throw error;
   }
   compileMs=now()-start;stats.compilations++;
  } else {cache.delete(key);stats.cacheHits++;}
  cache.set(key,runner);
  if (cache.size>cacheSize) cache.delete(cache.keys().next().value);
  const input=tensorFromNested(Array.from({length:height},(_,y)=>data.slice(y*width,(y+1)*width)));
  const start=now(),out=runner.run(input,alpha,{value});
  return {value:Array.from(out.data),backend:runner.backend,reason:'pure literal heatStep2d@j',compileMs,runMs:now()-start,cacheHit,
   shape:[height,width],halo:{top:1,bottom:1,left:1,right:1}};
 }
 return Object.freeze({execute, clearCache(){cache.clear();}, getStats(){return Object.freeze({...stats,cacheEntries:cache.size});}});
}
