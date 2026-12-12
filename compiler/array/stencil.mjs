// SPDX-License-Identifier: GPL-3.0-only
// Reference five-point Laplacian: pure numeric tensor kernel, no WebGPU/WASM claim.
import { makeTensor, tensorContiguous } from './tensor-ir.mjs';

export function stencilPlan2d(t,{boundary='periodic',value=0}={}){
 if(!t||t.rank!==2||t.dtype!=='f64'||t.shape.some(n=>n<3))throw new TypeError('2D f64 tensor with both dimensions >= 3 required');
 if(!['periodic','dirichlet'].includes(boundary)||!Number.isFinite(value))throw new TypeError('Invalid stencil boundary');
 return Object.freeze({operation:'stencil',dtype:'f64',shape:[...t.shape],
  radius:1,neighbors:4,dependencies:'nearest-neighbor',boundary,
  halo:{top:1,bottom:1,left:1,right:1},
  parallelism:'independent-cells-with-read-only-input',
  backend:'reference-js',note:'No partitioning or off-device execution yet'});
}
export function stencilLaplacian2d(t,{boundary='periodic',value=0}={}){
 const plan=stencilPlan2d(t,{boundary,value}),[height,width]=plan.shape,out=new Float64Array(height*width);
 const get=(x,y)=>{
  if(boundary==='periodic'){x=(x+width)%width;y=(y+height)%height;}
  else if(x<0||y<0||x>=width||y>=height)return value;
  return t.data[t.offset+y*t.strides[0]+x*t.strides[1]];
 };
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)
  out[y*width+x]=get(x-1,y)+get(x+1,y)+get(x,y-1)+get(x,y+1)-4*get(x,y);
 return makeTensor(out,[height,width]);
}
export function heatStep2d(t,alpha,options={}){
 if(!Number.isFinite(alpha)||alpha<=0||alpha>0.25)throw new TypeError('Explicit diffusion alpha must be in (0,0.25]');
 const lap=stencilLaplacian2d(t,options),u=tensorContiguous(t),out=new Float64Array(u.size);
 for(let i=0;i<out.length;i++)out[i]=u.data[i]+alpha*lap.data[i];
 return makeTensor(out,t.shape);
}
