// SPDX-License-Identifier: GPL-3.0-only
// Reference benchmark: periodic 2D heat equation, explicit five-point stencil.
// Written as ordinary FJSON AST to exercise the *actual* interpreter.
import { Interpreter } from '../js/fjson.mjs';
import { performance } from 'node:perf_hooks';

const binary=(op,a,b)=>['@'+op,a,b];
const plus=(a,b)=>binary('plus',a,b),minus=(a,b)=>binary('minus',a,b);
const mul=(a,b)=>binary('times',a,b),mod=(a,b)=>binary('mod',a,b);
const get=(array,index)=>['@get',array,index];
const n='@n',i='@i',u='@u',y=['@floor',['@divide',i,n]],x=mod(i,n);
const addr=(dx,dy)=>plus(mul(mod(plus(y,plus(n,dy)),n),n),mod(plus(x,plus(n,dx)),n));
const neighbours=[addr(-1,0),addr(1,0),addr(0,-1),addr(0,1)];
const lap=minus(neighbours.map(v=>get(u,v)).reduce(plus),mul(4,get(u,i)));
export function diffusionAst(size,alpha,input){
 if(!Number.isSafeInteger(size)||size<3||size>128||!Number.isFinite(alpha)||alpha<=0||alpha>0.25||!Array.isArray(input)||input.length!==size*size||!input.every(Number.isFinite))throw new TypeError('Invalid diffusion inputs');
 return ['@let',{'@n':size,'@u':['@quote',input]},['@map',['@function',[i],plus(get(u,i),mul(alpha,lap))],['@range',size*size]]];
}
export function diffusionInitial(size){
 return Array.from({length:size*size},(_,i)=>1+0.25*(Math.sin(2*Math.PI*(i%size)/size)+Math.sin(2*Math.PI*Math.floor(i/size)/size)));
}
export function diffusionJs(u,n,alpha){
 const out=new Array(u.length);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,l=y*n+(x+n-1)%n,r=y*n+(x+1)%n;
  const up=((y+n-1)%n)*n+x,down=((y+1)%n)*n+x;
  out[i]=u[i]+alpha*(u[l]+u[r]+u[up]+u[down]-4*u[i]);
 }
 return out;
}
const stats=u=>({mean:u.reduce((a,b)=>a+b,0)/u.length,rms:Math.sqrt(u.reduce((a,b)=>a+(b-1)**2,0)/u.length)});
export function runDiffusionBenchmark({size=12,steps=6,alpha=0.1}={}){
 if(!Number.isSafeInteger(steps)||steps<1||steps>100||!Number.isSafeInteger(size)||size<3||size>128)throw new TypeError('Invalid benchmark dimensions');
 const vm=new Interpreter({maxSteps:1_000_000,maxDepth:100});
 let actual=diffusionInitial(size),reference=[...actual];
 const initial=stats(actual),factor=1-4*alpha*(1-Math.cos(2*Math.PI/size));
 const start=performance.now();
 for(let t=0;t<steps;t++){actual=vm.eval(diffusionAst(size,alpha,actual));}
 const interpreterMs=performance.now()-start;
 const startRef=performance.now();
 for(let t=0;t<steps;t++)reference=diffusionJs(reference,size,alpha);
 const referenceMs=performance.now()-startRef;
 const error=Math.max(...actual.map((v,i)=>Math.abs(v-reference[i])));
 const last=stats(actual);
 const predictedRms=initial.rms*factor**steps;
 return {kernel:'periodic-heat-2d',backend:'fjson-interpreter',size,steps,alpha,
  interpreterMs,referenceMs,maxError:error,massDrift:Math.abs(last.mean-initial.mean),
  rmsError:Math.abs(last.rms-predictedRms),predictedRms,observedRms:last.rms,
  cellsPerSecond:size*size*steps/(interpreterMs/1000)};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const report=runDiffusionBenchmark({size:Number(process.argv[2]??12),steps:Number(process.argv[3]??6)});
 process.stdout.write(JSON.stringify(report,null,2)+'\n');
 if(report.maxError>1e-11||report.massDrift>1e-11||report.rmsError>1e-11)process.exitCode=1;
}
