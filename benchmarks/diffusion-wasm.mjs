// SPDX-License-Identifier: GPL-3.0-only
// Reproducible performance comparison: compile time vs warm execution vs JS reference.
// The scientific application is defined by the *same* FJSON/J heatStep2d semantics.
import { performance } from 'node:perf_hooks';
import { tensorFromNested } from '../compiler/array/tensor-ir.mjs';
import { heatStep2d } from '../compiler/array/stencil.mjs';
import { compileHeatStencil2d } from '../compiler/wasm/stencil.mjs';
import { runDiffusionBenchmark,diffusionInitial } from './diffusion-2d.mjs';

export function benchmarkWasmStencil({size=32,steps=10,alpha=.1,boundary='periodic',simd=false}={}){
 if(!Number.isSafeInteger(size)||size<3||size>512||!Number.isSafeInteger(steps)||steps<1||steps>1000)throw new TypeError('Invalid benchmark size/steps');
 const input=diffusionInitial(size),t=tensorFromNested(Array.from({length:size},(_,i)=>input.slice(i*size,(i+1)*size)));
 let s=performance.now(),kernel=compileHeatStencil2d(size,size,{boundary,simd}),compileMs=performance.now()-s;
 s=performance.now();const runner=kernel.instantiate();const instantiateMs=performance.now()-s;
 runner.run(t,alpha); // warmup
 runner.runSteps(t,alpha,{steps:Math.min(steps,2)}); // warmup internal ping-pong path
 let current=t;s=performance.now();
 for(let i=0;i<steps;i++)current=runner.run(current,alpha);
 const wasmMs=performance.now()-s;
 s=performance.now();const multiStep=runner.runSteps(t,alpha,{steps});
 const wasmMultiStepMs=performance.now()-s;
 let ref=t;s=performance.now();
 for(let i=0;i<steps;i++)ref=heatStep2d(ref,alpha,{boundary});
 const referenceMs=performance.now()-s;
 const maxError=current.data.reduce((a,v,i)=>Math.max(a,Math.abs(v-ref.data[i])),0);
 const multiStepMaxError=multiStep.data.reduce((a,v,i)=>Math.max(a,Math.abs(v-ref.data[i])),0);
 const result={benchmark:'heat-2d',backend:kernel.backend,size,steps,alpha,boundary,compileMs,instantiateMs,wasmMs,wasmMultiStepMs,referenceMs,
  maxError,cellsPerSecond:size*size*steps/(wasmMs/1000),
  multiStepMaxError,multiStepCellsPerSecond:size*size*steps/(wasmMultiStepMs/1000),
  note:'Wall-clock includes input and output copies. wasmMultiStepMs invokes one WASM entry and copies only the final grid.'};
 if(size<=12&&steps<=10){
  const interpreter=runDiffusionBenchmark({size,steps,alpha});
  result.interpreterMs=interpreter.interpreterMs;
  result.interpreterMaxError=interpreter.maxError;
 }
 if(maxError>1e-11||multiStepMaxError>1e-11)throw new Error('WASM/reference mismatch: '+Math.max(maxError,multiStepMaxError));
 return result;
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href)
 process.stdout.write(JSON.stringify(benchmarkWasmStencil({size:Number(process.argv[2]??32),steps:Number(process.argv[3]??10),simd:process.argv[4]==="--simd"}),null,2)+'\n');
