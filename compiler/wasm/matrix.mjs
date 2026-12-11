// SPDX-License-Identifier: GPL-3.0-only
// Fixed-shape f64 matrix multiplication, host API. Checked ordered dot products.
import {compileWasm} from './compiler.mjs';
function matU(n){const a=[];do{const x=n%128;n=Math.floor(n/128);a.push(x|(n?128:0));}while(n);return a;}
function matI(n){const a=[];for(;;){let x=n&127;n>>=7;const done=(n===0&&!(x&64))||(n===-1&&(x&64));a.push(x|(done?0:128));if(done)return a;}}
function matSection(id,a){return [id,...matU(a.length),...a];}
export function compileMatrixMultiply(m,k,n,{shared=false}={}){
 if(![m,k,n].every(x=>Number.isSafeInteger(x)&&x>=1&&x<=1024)||m*k*n>10000000)throw new RangeError('matrix shape/work limit');
 const aSize=m*k,bSize=k*n,cSize=m*n,bBase=aSize*8,cBase=(aSize+bSize)*8;
 const pages=Math.ceil((aSize+bSize+cSize)*8/65536);
 // Reuse the checked scalar helper, extracted from the compiler's zero-parameter module.
 const base=compileWasm(0).binary;let pos=8,helper;
 function readU(){let x=0,s=0,b;do{b=base[pos++];x+=(b&127)*2**s;s+=7;}while(b&128);return x;}
 while(pos<base.length){const id=base[pos++],size=readU(),end=pos+size;if(id===10){readU();const len=readU();helper=Array.from(base.slice(pos,pos+len));break;}pos=end;}
 if(!helper)throw Error('missing checked arithmetic helper');
 const get=i=>[0x20,i],set=i=>[0x21,i],i=x=>[0x41,...matI(x)];
 const fzero=[0x44,0,0,0,0,0,0,0,0];
 // locals i,j,p (i32), acc (f64); no imported functions.
 const shift=shared?3:0;
 const address=(row,width,col,offset=0)=>[...get(row+shift),...i(width),0x6c,...get(col+shift),0x6a,...i(8),0x6c,...(shared?get(offset===bBase?1:offset===cBase?2:0):i(offset)),0x6a];
 const loop=(v,bound,body)=>{v+=shift;return [...i(0),...set(v),0x02,0x40,0x03,0x40,...get(v),...i(bound),0x4e,0x0d,1,...body,...get(v),...i(1),0x6a,...set(v),0x0c,0,0x0b,0x0b];};
 const dot=[...fzero,...set(3+shift),...loop(2,k,[...get(3+shift),...address(0,k,2),0x2b,3,0,...address(2,n,1,bBase),0x2b,3,0,0xa2,0x10,0,0xa0,0x10,0,...set(3+shift)]),...address(0,n,1,cBase),...get(3+shift),0x39,3,0];
 const body=[2,3,0x7f,1,0x7c,...loop(0,m,loop(1,n,dot)),0x0b];
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,...matSection(1,[2,0x60,1,0x7c,1,0x7c,0x60,...(shared?[3,0x7f,0x7f,0x7f]:[0]),0]),...(shared?matSection(2,[1,3,101,110,118,6,109,101,109,111,114,121,2,0,0]):[]),...matSection(3,[2,0,1]),...(shared?[]:matSection(5,[1,1,...matU(pages),...matU(pages)])),...matSection(7,shared?[1,3,114,117,110,0,1]:[2,3,114,117,110,0,1,6,109,101,109,111,114,121,2,0]),...matSection(10,[2,...matU(helper.length),...helper,...matU(body.length),...body])]);
 if(shared)return {binary,shape:[m,k,n],instantiate(memory){return new WebAssembly.Instance(new WebAssembly.Module(binary),{env:{memory}}).exports.run;}};
 return {binary,shape:[m,k,n],instantiate(){
   const module=new WebAssembly.Module(binary),instance=new WebAssembly.Instance(module,{});
   function flatten(x,rows,cols){
     if(!Array.isArray(x)||x.length!==rows)throw new TypeError('matrix row count');
     const flat=[];for(const row of x){if(!Array.isArray(row)||row.length!==cols)throw new TypeError('matrix column count');for(const v of row){if(typeof v!=='number'||!Number.isFinite(v))throw new TypeError('finite matrix elements required');flat.push(v);}}return flat;
   }
   return {module,run(a,b){
     const x=flatten(a,m,k),y=flatten(b,k,n),view=new DataView(instance.exports.memory.buffer);
     x.forEach((v,p)=>view.setFloat64(p*8,v,true));y.forEach((v,p)=>view.setFloat64(bBase+p*8,v,true));
     instance.exports.run();
     return Array.from({length:m},(_,r)=>Array.from({length:n},(_,c)=>view.getFloat64(cBase+(r*n+c)*8,true)));
   }};
 }};
}

// Shared validation and checked reference implementation for Studio adapters.
export function matrixShape(a,b){
 if(!Array.isArray(a)||!a.length||!Array.isArray(b)||!b.length||!Array.isArray(a[0])||!a[0].length||!Array.isArray(b[0])||!b[0].length)throw new TypeError('nonempty rectangular numeric matrices required');
 const m=a.length,k=a[0].length,n=b[0].length;
 if(![m,k,n].every(x=>x<=1024)||m*k*n>10000000)throw new RangeError('matrix shape/work limit');
 if(b.length!==k||a.some(r=>!Array.isArray(r)||r.length!==k||r.some(v=>typeof v!=='number'||!Number.isFinite(v)))||b.some(r=>!Array.isArray(r)||r.length!==n||r.some(v=>typeof v!=='number'||!Number.isFinite(v))))throw new TypeError('incompatible or nonnumeric matrices');
 return [m,k,n];
}
export function matrixReference(a,b){
 const [m,k,n]=matrixShape(a,b);
 const check=v=>{if(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v)))throw new RangeError('matrix arithmetic outside safe range');return v;};
 return Array.from({length:m},(_,i)=>Array.from({length:n},(_,j)=>{let s=0;for(let p=0;p<k;p++)s=check(s+check(a[i][p]*b[p][j]));return s;}));
}

// FP32 products and accumulation in original K order, SIMD across output columns.
export function compileMixedMatrix(m,k,n,dtype,{simd=true,transposed=false}={}){
 if(![m,k,n].every(x=>Number.isSafeInteger(x)&&x>=1)||!Number.isSafeInteger(m*k*n)||m*k*n>(transposed?32000000:20000000)||!['F32','BF16','Q8','Q4'].includes(dtype)||(transposed&&(!['F32','BF16'].includes(dtype)||m!==1)))throw RangeError('mixed matrix shape/work or dtype limit');
 const g=x=>[0x20,x],s=x=>[0x21,x],i=x=>[0x41,...matI(x)],fd=(op,...args)=>[0xfd,...matU(op),...args];
 const zero=[0x43,0,0,0,0],limit=[0x43,0,0,0,0x5a];
 const check=[0,...g(0),0x8b,...limit,0x5d,0x45,0x04,0x40,0x00,0x0b,...g(0),0x0b];
 const check4=[0,...g(0),...fd(224),...limit,...fd(19),...fd(67),...fd(163),0x45,0x04,0x40,0x00,0x0b,...g(0),0x0b];
 const vector=simd&&n>=4,runIndex=vector?2:1,callCheck=[0x10,0],callCheck4=[0x10,1];
 const col=l=>[...g(5),...(l?[...i(l),0x6a]:[])];
 const idx=l=>transposed?[...col(l),...i(k),0x6c,...g(6),0x6a]:[...g(6),...i(n),0x6c,...col(l),0x6a];
 const ptr=(base,index,width)=>[...g(base),...index,...(width===1?[]:[...i(width),0x6c]),0x6a];
 const a=()=>[...ptr(0,[...g(4),...i(k),0x6c,...g(6),0x6a],4),0x2a,2,0];
 const dst=()=>ptr(2,[...g(4),...i(n),0x6c,...g(5),0x6a],4);
 const scale=l=>[...ptr(3,col(l),4),0x2a,2,0];
 const weight=l=>{
   if(dtype==='F32')return [...ptr(1,idx(l),4),0x2a,2,0];
   if(dtype==='BF16')return [...ptr(1,idx(l),2),0x2f,1,0,...i(16),0x74,0xbe];
   const q=dtype==='Q8'?[...ptr(1,idx(l),1),0x2c,0,0]:[...ptr(1,[...idx(l),...i(1),0x76],1),0x2d,0,0,...idx(l),...i(1),0x71,...i(2),0x74,0x76,...i(15),0x71,...i(28),0x74,...i(28),0x75];
   return [...q,0xb2,...scale(l),0x94,...callCheck];
 };
 // Dequantize four adjacent output columns in one vector, preserving
 // the old per-lane scale, product and accumulation rounding order.
 const scales4=()=>[...ptr(3,col(0),4),...fd(0,2,0)];
 const signedBytesToF32=[...fd(135),...fd(167),...fd(250)];
 const packedQ4=()=>[...ptr(1,[...idx(0),...i(1),0x76],1),...fd(8,0,0)];
 const duplicateNibbles=()=>[...packedQ4(),...packedQ4(),...fd(13,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0)];
 const weights4=()=>{
   if(!transposed&&dtype==='F32')return [...ptr(1,idx(0),4),...fd(0,2,0)];
   if(!transposed&&dtype==='BF16')return [...ptr(1,idx(0),2),...fd(4,1,0),...i(16),...fd(171)];
   if(dtype==='Q8')return [...ptr(1,idx(0),1),...fd(92,0,0),...signedBytesToF32,...scales4(),...fd(230),...callCheck4];
   // Even row width guarantees the group starts on a byte boundary.
   if(dtype==='Q4'&&n%2===0)return [...duplicateNibbles(),...i(4),...fd(107),...i(4),...fd(108),...duplicateNibbles(),...i(4),...fd(108),...fd(12,255,0,255,0,0,0,0,0,0,0,0,0,0,0,0,0),...fd(82),...signedBytesToF32,...scales4(),...fd(230),...callCheck4];
   return [...weight(0),...fd(19),...weight(1),...fd(32,1),...weight(2),...fd(32,2),...weight(3),...fd(32,3)];
 };
 const loop=(v,start,bound,step,body)=>[...i(start),...s(v),0x02,0x40,0x03,0x40,...g(v),...i(bound),0x4e,0x0d,1,...body,...g(v),...i(step),0x6a,...s(v),0x0c,0,0x0b,0x0b];
 const scalar=[...zero,...s(7),...loop(6,0,k,1,[...g(7),...a(),...weight(0),0x94,...callCheck,0x92,...callCheck,...s(7)]),...dst(),...g(7),0x38,2,0];
 const vec=[...zero,...fd(19),...s(8),...loop(6,0,k,1,[...g(8),...a(),...fd(19),...weights4(),...fd(230),...callCheck4,...fd(228),...callCheck4,...s(8)]),...dst(),...g(8),...fd(11,2,0)];
 const tail=vector?n-n%4:0;
 const body=[...(vector?[3,3,0x7f,1,0x7d,1,0x7b]:[2,3,0x7f,1,0x7d]),...loop(4,0,m,1,[...(vector?loop(5,0,tail,4,vec):[]),...loop(5,tail,n,1,scalar)]),0x0b];
 const types=[vector?3:2,0x60,1,0x7d,1,0x7d,...(vector?[0x60,1,0x7b,1,0x7b]:[]),0x60,4,0x7f,0x7f,0x7f,0x7f,0];
 const bodies=vector?[check,check4,body]:[check,body];
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,...matSection(1,types),...matSection(2,[1,3,101,110,118,6,109,101,109,111,114,121,2,0,0]),...matSection(3,vector?[3,0,1,2]:[2,0,1]),...matSection(7,[1,3,114,117,110,0,runIndex]),...matSection(10,[bodies.length,...bodies.flatMap(b=>[...matU(b.length),...b])])]);
 return {binary,simd:vector,instantiate(memory){return new WebAssembly.Instance(new WebAssembly.Module(binary),{env:{memory}}).exports.run;}};
}
