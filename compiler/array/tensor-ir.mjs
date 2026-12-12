// SPDX-License-Identifier: GPL-3.0-only
// Compiler-oriented, immutable tensor descriptors. Not a new FJSON primitive.
const MAX_ELEMENTS=4_000_000;
const DTYPES=Object.freeze({f64:Float64Array,f32:Float32Array,i32:Int32Array});
const isInt=n=>Number.isSafeInteger(n)&&n>=0;
export function tensorSize(shape){
 if(!Array.isArray(shape)||shape.length>12||!shape.every(isInt))throw new TypeError('Invalid tensor shape');
 let size=1;
 for(const d of shape){size*=d;if(!Number.isSafeInteger(size)||size>MAX_ELEMENTS)throw new RangeError('Tensor exceeds 4 million elements');}
 return size;
}
export function tensorStrides(shape){
 tensorSize(shape);
 let stride=1;const strides=new Array(shape.length);
 for(let i=shape.length-1;i>=0;i--){strides[i]=stride;stride*=shape[i];}
 return strides;
}
export function inferShape(value){
 const seen=new Set(),walk=(node,depth)=>{
  if(depth>12)throw new RangeError('Tensor rank exceeds 12');
  if(Array.isArray(node)){
   if(seen.has(node))throw new TypeError('Cyclic array');
   seen.add(node);
   const child=node.length?walk(node[0],depth+1):[];
   for(let i=1;i<node.length;i++){
    const other=walk(node[i],depth+1);
    if(other.length!==child.length||other.some((v,j)=>v!==child[j]))throw new TypeError('Ragged array is not a tensor');
   }
   seen.delete(node);
   return [node.length,...child];
  }
  if(typeof node!=='number'||!Number.isFinite(node))throw new TypeError('Tensor requires finite numeric scalars');
  return [];
 };
 const shape=walk(value,0);tensorSize(shape);return shape;
}
export function tensorFromNested(value,dtype='f64'){
 const Constructor=DTYPES[dtype];if(!Constructor)throw new TypeError('Unsupported tensor dtype');
 const shape=inferShape(value),flat=[];
 const collect=node=>Array.isArray(node)?node.forEach(collect):flat.push(node);
 collect(value);
 if(dtype==='i32'&&!flat.every(x=>Number.isInteger(x)&&x>=-2147483648&&x<=2147483647))throw new TypeError('i32 data out of range');
 const data=new Constructor(flat);
 if(!Array.from(data).every(Number.isFinite))throw new TypeError('Tensor dtype overflow');
 return makeTensor(data,shape);
}
export function makeTensor(data,shape,{strides=tensorStrides(shape),offset=0}={}){
 const size=tensorSize(shape);
 if(!ArrayBuffer.isView(data)||data instanceof DataView)throw new TypeError('Tensor requires typed array');
 const dtype=Object.keys(DTYPES).find(d=>data instanceof DTYPES[d]);
 if(!dtype)throw new TypeError('Unsupported tensor storage');
 if(!Array.isArray(strides)||strides.length!==shape.length||!strides.every(isInt)||!isInt(offset))throw new TypeError('Invalid strides or offset');
 const last=offset+shape.reduce((s,n,i)=>s+(n? (n-1)*strides[i]:0),0);
 if(size&&last>=data.length)throw new RangeError('Tensor view exceeds storage');
 if(!size&&offset>data.length)throw new RangeError('Tensor offset exceeds storage');
 return Object.freeze({dtype,shape:Object.freeze([...shape]),rank:shape.length,strides:Object.freeze([...strides]),offset,size,data});
}
export function tensorTranspose(t,axes=[...t.shape.keys()].reverse()){
 if(!Array.isArray(axes)||axes.length!==t.rank||new Set(axes).size!==t.rank||axes.some(a=>!Number.isInteger(a)||a<0||a>=t.rank))throw new TypeError('Invalid permutation');
 return makeTensor(t.data,axes.map(a=>t.shape[a]),{strides:axes.map(a=>t.strides[a]),offset:t.offset});
}
export function tensorContiguous(t){
 const ArrayType=DTYPES[t.dtype],out=new ArrayType(t.size),coords=new Array(t.rank).fill(0);
 for(let i=0;i<t.size;i++){
  let offset=t.offset;
  for(let d=0;d<t.rank;d++)offset+=coords[d]*t.strides[d];
  out[i]=t.data[offset];
  for(let d=t.rank-1;d>=0;d--){if(++coords[d]<t.shape[d])break;coords[d]=0;}
 }
 return makeTensor(out,t.shape);
}
export function tensorReshape(t,shape){
 if(tensorSize(shape)!==t.size)throw new RangeError('Reshape changes element count');
 const contiguous=tensorStrides(t.shape).every((n,i)=>n===t.strides[i]);
 return contiguous?makeTensor(t.data,shape,{offset:t.offset}):makeTensor(tensorContiguous(t).data,shape);
}
export function broadcastShape(a,b){
 tensorSize(a);tensorSize(b);
 const size=Math.max(a.length,b.length),out=[];
 for(let i=0;i<size;i++){
  const x=a[a.length-1-i]??1,y=b[b.length-1-i]??1;
  if(x!==y&&x!==1&&y!==1)throw new TypeError('Incompatible broadcast shapes');
  // Empty dimensions must remain empty when broadcast with size one.
  out.unshift(x===1?y:y===1?x:x);
 }
 tensorSize(out);return out;
}
export function arrayPlan(operation,inputs){
 if(!['map','outer','reduce','scan','stencil'].includes(operation))throw new TypeError('Unsupported array operator');
 if(!Array.isArray(inputs)||!inputs.length||inputs.some(t=>!t||!Array.isArray(t.shape)))throw new TypeError('Tensor inputs required');
 const shapes=inputs.map(t=>t.shape),output=operation==='outer'?[...shapes[0],...shapes[1]]:operation==='reduce'?[]:shapes.reduce(broadcastShape);
 const elements=tensorSize(output);
 return Object.freeze({operation,shape:Object.freeze(output),elements,parallelism:operation==='reduce'?'tree-reduction':operation==='scan'?'prefix-dependency':operation==='stencil'?'halo-dependent':'independent-elements',
  workgroupCandidate:elements>=1024&&operation!=='scan',
  dtype:inputs[0].dtype,
  note:'Descriptive planning metadata only; no scheduling or kernel generation yet'});
}
