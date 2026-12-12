// Run the *same* FJSON/J AST through the automatic dispatcher and interpreter.
import { performance } from 'node:perf_hooks';
import { diffusionInitial } from './diffusion-2d.mjs';
import { createJArrayExecutor } from '../compiler/wasm/j-auto.mjs';

export function benchmarkJAuto({size=24,iterations=5,alpha=.1,minCells=64}={}){
 if(!Number.isSafeInteger(size)||size<3||size>128||!Number.isSafeInteger(iterations)||iterations<1||iterations>50)throw new TypeError('Invalid benchmark inputs');
 const executor=createJArrayExecutor({minCells,maxSteps:5_000_000});
 let data=diffusionInitial(size),compiled=0,wasmTime=0,interpreterTime=0,maxError=0,mode='';
 for(let i=0;i<iterations;i++){
  const ast=['@heatStep2d@j',['@quote',data],size,size,alpha,'periodic',0];
  const compiledResult=executor.execute(ast),ref=executor.execute(ast,{backend:'interpreter'});
  compiled+=compiledResult.compileMs;wasmTime+=compiledResult.runMs;interpreterTime+=ref.runMs;mode=compiledResult.backend;
  maxError=Math.max(maxError,...compiledResult.value.map((x,j)=>Math.abs(x-ref.value[j])));
  data=compiledResult.value;
 }
 if(maxError>1e-11)throw new Error('Automatic dispatch diverged from FJSON/J reference: '+maxError);
 return {benchmark:'diffusion-2d-fjson-j',size,iterations,alpha,backend:mode,compileMs:compiled,
  executionMs:wasmTime,interpreterMs:interpreterTime,maxError,
  speedup:interpreterTime/wasmTime,cache:executor.getStats(),
  note:'Node wall-clock; interpreter included per-step setup; warm WASM cache excludes compilation time'};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href)
 process.stdout.write(JSON.stringify(benchmarkJAuto({size:Number(process.argv[2]??24),iterations:Number(process.argv[3]??5)}),null,2)+'\n');
