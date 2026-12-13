// SPDX-License-Identifier: GPL-3.0-only
// Execute scripts/j-diffusion.fjsonl through FJSON/J and compare WASM FP64.
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {Interpreter} from '../js/fjson.mjs';
import {ModuleLoader} from '../js/modules.mjs';
import {jModuleSource} from '../web/j-library.mjs';
import {compileHeatStencil2d} from '../compiler/wasm/stencil.mjs';
import {tensorFromNested} from '../compiler/array/tensor-ir.mjs';

const script=readFileSync(new URL('./j-diffusion.fjsonl',import.meta.url),'utf8')
 .trim().split(/\r?\n/).map(line=>JSON.parse(line));
if(script.length!==2||JSON.stringify(script[0])!==JSON.stringify(['@import','j'])||script[1]?.[0]!=='@heatStep2d@j')
 throw Error('Expected the J import and heatStep2d@j JSONL example');
const [,quoted,sourceWidth,sourceHeight,alpha,boundary,value]=script[1];
const steps=Number(process.argv[2]??12),size=Number(process.argv[3]??sourceWidth);
if(!Number.isSafeInteger(steps)||steps<1||steps>100||!Number.isSafeInteger(size)||size<3||size>64)
 throw new RangeError('Usage: node scripts/run-j-diffusion.mjs [steps 1–100] [grid-size 3–64]');
const initial=size===sourceWidth&&size===sourceHeight?quoted[1]:Array.from({length:size*size},(_,i)=>
 1+0.25*(Math.sin(2*Math.PI*(i%size)/size)+Math.sin(2*Math.PI*Math.floor(i/size)/size)));
const makeAst=data=>['@heatStep2d@j',['@quote',data],size,size,alpha,boundary,value];

const vm=new Interpreter({maxSteps:12_000_000,maxDepth:128});
const loader=new ModuleLoader(vm,{j:jModuleSource});
loader.load(JSON.stringify(script[0]));
let interpreted=initial;
let start=performance.now();
for(let i=0;i<steps;i++)interpreted=vm.eval(makeAst(interpreted));
const interpreterMs=performance.now()-start;

const tensor=tensorFromNested(Array.from({length:size},(_,y)=>initial.slice(y*size,(y+1)*size)));
const runner=compileHeatStencil2d(size,size,{boundary,simd:true}).instantiate();
start=performance.now();
const compiled=runner.runSteps(tensor,alpha,{steps,value});
const wasmMs=performance.now()-start;
const maxAbsError=compiled.data.reduce((m,x,i)=>Math.max(m,Math.abs(x-interpreted[i])),0);
const report={example:'FJSON/J periodic heat diffusion',source:'scripts/j-diffusion.fjsonl',shape:[size,size],steps,alpha,boundary,
 interpreterMs,wasmMs,wasmBackend:runner.backend,maxAbsError,result:Array.from(compiled.data)};
process.stdout.write(JSON.stringify(report,null,2)+'\n');
if(maxAbsError>1e-11)process.exitCode=1;
