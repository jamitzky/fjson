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
