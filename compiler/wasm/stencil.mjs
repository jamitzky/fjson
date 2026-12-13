// SPDX-License-Identifier: GPL-3.0-only
// Shape-specialized scalar and SIMD FP64 WebAssembly code generation for a pure FJSON/J
// five-point heat-step operation. No JS per-cell arithmetic in the WASM path.
// The generated module has its own memory; no host imports or filesystem access.
import { makeTensor, tensorContiguous } from '../array/tensor-ir.mjs';
import { stencilPlan2d } from '../array/stencil.mjs';

const MAX_CELLS=1_000_000;
const unsigned=n=>{const out=[];do{let b=n%128;n=Math.floor(n/128);out.push(b|(n?128:0));}while(n);return out;};
const signed=n=>{const out=[];let x=n|0;for(;;){let b=x&127;x>>=7;const done=(x===0&&(b&64)===0)||(x===-1&&(b&64)!==0);out.push(b|(done?0:128));if(done)return out;}};
const section=(id,data)=>[id,...unsigned(data.length),...data];
const utf8=s=>[...new TextEncoder().encode(s)];
const exportEntry=(s,kind,index)=>[...unsigned(utf8(s).length),...utf8(s),kind,...unsigned(index)];
const get=i=>[0x20,...unsigned(i)],set=i=>[0x21,...unsigned(i)];
const k=n=>[0x41,...signed(n)];
const add=(a,b)=>[...a,...b,0x6a],sub=(a,b)=>[...a,...b,0x6b];
const mul8=a=>[...a,...k(8),0x6c];
const indexLoad=a=>[...add(get(2),mul8(a)),0x2b,3,0];
const center=()=>indexLoad(get(4));
const select=(cond,yes,no)=>[...yes,...no,...cond,0x1b];
const ifF64=(cond,yes,no)=>[...cond,0x04,0x7c,...yes,0x05,...no,0x0b];
const eq=(a,b)=>[...a,...b,0x46],less=(a,b)=>[...a,...b,0x49],greaterEq=(a,b)=>[...a,...b,0x4f];
const neighbor=(boundary,cond,wrap,direct)=>{
 const c=cond(),d=indexLoad(direct()),w=indexLoad(wrap());
 return boundary==='periodic'?indexLoad(select(c,wrap(),direct())):ifF64(c,get(1),d);
};
// Probe f64x2.splat once. A failed feature probe leaves scalar WASM available.
let simdAvailable;
function stencilSimdSupported(){
 return simdAvailable ??= WebAssembly.validate(new Uint8Array([
  0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,
  10,10,1,8,0,65,0,183,253,20,26,11
 ]));
}
function interiorPairs(width,total,outputAddr){
 const op=n=>[0xfd,...unsigned(n)];
 const load=offset=>[...add(get(2),mul8(add(get(4),k(offset)))),...op(0),3,0];
 const splat=a=>[...a,...op(20)];
 const lap=[...load(-1),...load(1),...op(240),...load(-width),...op(240),
  ...load(width),...op(240),...splat([...k(4),0xb7]),...load(0),...op(242),...op(241)];
 // Enter at column one, after the scalar left edge. Both lanes and all
 // neighbours must be in bounds. Continue scalar processing at the tail.
 return [
  ...eq(get(5),k(1)),...greaterEq(get(4),k(width)),0x71,
  ...less(get(4),k(total-width)),0x71,0x04,0x40,
   0x03,0x40,
    ...outputAddr,...load(0),...splat(get(0)),...lap,...op(242),...op(240),...op(11),3,0,
    ...add(get(4),k(2)),...set(4),...add(get(5),k(2)),...set(5),
    ...less(get(5),k(width-2)),0x0d,0,
   0x0b,
  0x0b
 ];
}
export function compileHeatStencil2d(width,height,{boundary='periodic',simd=false}={}){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<3||height<3||width*height>MAX_CELLS)throw new RangeError('WASM stencil requires 3x3 to 1 million cells');
 if(!['periodic','dirichlet'].includes(boundary))throw new TypeError('Unknown stencil boundary');
 if(typeof WebAssembly==='undefined')throw new Error('WebAssembly unavailable');
 if(typeof simd!=='boolean')throw new TypeError('Expected boolean simd');
 const vectorized=simd && width>=4 && stencilSimdSupported();
 const backend=vectorized?'wasm-f64-simd':'wasm-f64-scalar';
 const total=width*height,bytes=total*8,pages=Math.ceil((bytes*2)/65536);
 const left=neighbor(boundary,()=>eq(get(5),k(0)),()=>add(get(4),k(width-1)),()=>sub(get(4),k(1)));
 const right=neighbor(boundary,()=>eq(get(5),k(width-1)),()=>sub(get(4),k(width-1)),()=>add(get(4),k(1)));
 const top=neighbor(boundary,()=>less(get(4),k(width)),()=>add(get(4),k(total-width)),()=>sub(get(4),k(width)));
 const bottom=neighbor(boundary,()=>greaterEq(get(4),k(total-width)),()=>sub(get(4),k(total-width)),()=>add(get(4),k(width)));
 // Preserve the FJSON reference arithmetic tree: (((L+R)+U)+D) - 4*C.
 const lap=[...left,...right,0xa0,...top,0xa0,...bottom,0xa0,
   ...k(4),0xb7,...center(),0xa2,0xa1];
 const next=[...center(),...get(0),...lap,0xa2,0xa0];
 const outputAddr=add(get(3),mul8(get(4)));
 const code=[
  ...k(0),...set(4),
  0x02,0x40, // block
  0x03,0x40, // loop
  ...greaterEq(get(4),k(total)),0x0d,1,
  ...get(4),...k(width),0x70,...set(5), // x = index % width
  ...(vectorized?interiorPairs(width,total,outputAddr):[]),
  ...outputAddr,...next,0x39,3,0, // store f64
  ...add(get(4),k(1)),...set(4),0x0c,0,
  0x0b,0x0b,0x0b
 ];
 const body=[1,2,0x7f,...code]; // one local group: index and x as i32
 const stepCode=[
  ...k(0),...set(3),...k(bytes),...set(4),...k(0),...set(5),
  0x02,0x40,0x03,0x40,
   ...greaterEq(get(5),get(2)),0x0d,1,
   ...get(0),...get(1),...get(3),...get(4),0x10,0,
   ...get(3),...set(6),...get(4),...set(3),...get(6),...set(4),
   ...add(get(5),k(1)),...set(5),0x0c,0,
  0x0b,0x0b,0x0b
 ];
 const stepBody=[1,4,0x7f,...stepCode];
 const binary=new Uint8Array([
  0,97,115,109,1,0,0,0,
  ...section(1,[2,0x60,4,0x7c,0x7c,0x7f,0x7f,0,0x60,3,0x7c,0x7c,0x7f,0]),
  ...section(3,[2,0,1]),
  ...section(5,[1,0,...unsigned(pages)]),
  ...section(7,[3,...exportEntry('memory',2,0),...exportEntry('run',0,0),...exportEntry('runSteps',0,1)]),
  ...section(10,[2,...unsigned(body.length),...body,...unsigned(stepBody.length),...stepBody])
 ]);
 const module=new WebAssembly.Module(binary);
 return Object.freeze({width,height,boundary,binary,module,backend,
  cells:total,requiredBytes:2*bytes,halo:{top:1,bottom:1,left:1,right:1},
  instantiate(){
   const instance=new WebAssembly.Instance(module,{}),memory=instance.exports.memory;
   const input=new Float64Array(memory.buffer,0,total);
   const output=new Float64Array(memory.buffer,bytes,total);
   const check=(t,alpha,value)=>{
    const plan=stencilPlan2d(t,{boundary,value});
    if(plan.shape[0]!==height||plan.shape[1]!==width)throw new TypeError('WASM stencil shape mismatch');
    if(!Number.isFinite(alpha)||alpha<=0||alpha>0.25)throw new TypeError('Invalid diffusion alpha');
    input.set(tensorContiguous(t).data);
   };
   const copyResult=offset=>{
    const result=new Float64Array(new Float64Array(memory.buffer,offset,total));
    if(!result.every(Number.isFinite))throw new RangeError('Non-finite WASM stencil result');
    return makeTensor(result,[height,width]);
   };
   return Object.freeze({run(t,alpha,{value=0}={}){
    check(t,alpha,value);instance.exports.run(alpha,value,0,bytes);
    return copyResult(bytes);
   },runSteps(t,alpha,{steps,value=0}={}){
    if(!Number.isSafeInteger(steps)||steps<0||steps>1_000_000)throw new RangeError('steps must be an integer from 0 to 1,000,000');
    check(t,alpha,value);instance.exports.runSteps(alpha,value,steps);
    return copyResult(steps%2?bytes:0);
   },memory,backend});
  }});
}
