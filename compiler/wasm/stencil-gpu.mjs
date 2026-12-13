// SPDX-License-Identifier: GPL-3.0-only
// F32 WebGPU implementation of the pure FJSON/J five-point heat stencil.
const MAX_CELLS=1_000_000;
const pipelineCaches=new WeakMap();
async function getPipeline(device,source){
 let cache=pipelineCaches.get(device);
 if(!cache){cache=new Map();pipelineCaches.set(device,cache);}
 if(cache.has(source)){const pipeline=cache.get(source);cache.delete(source);cache.set(source,pipeline);return {pipeline,compileMs:0,cacheHit:true};}
 const started=performance.now();
 const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module:device.createShaderModule({code:source}),entryPoint:'main'}});
 cache.set(source,pipeline);if(cache.size>16)cache.delete(cache.keys().next().value);
 return {pipeline,compileMs:performance.now()-started,cacheHit:false};
}
export function compileGpuHeatStencil2d(width,height,{boundary='periodic'}={}){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<3||height<3||width*height>MAX_CELLS)
  throw new RangeError('WebGPU stencil requires 3x3 to 1 million cells');
 if(!['periodic','dirichlet'].includes(boundary))throw new TypeError('Unknown stencil boundary');
 const u=n=>`${n}u`;
 const lines=[
  'struct Params { width:u32, height:u32, alpha:f32, value:f32, };',
  '@group(0) @binding(0) var<storage,read> src:array<f32>;',
  '@group(0) @binding(1) var<storage,read_write> dst:array<f32>;',
  '@group(0) @binding(2) var<uniform> p:Params;',
  '@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3<u32>){',
  ` let i=id.x;if(i>=${u(width*height)}){return;}`,
  ` let x=i%${u(width)};let y=i/${u(width)};let c=src[i];`,
 ];
 if(boundary==='periodic'){
  lines.push(
   ` let lx=select(x-1u,${u(width-1)},x==0u);let rx=select(x+1u,0u,x==${u(width-1)});`,
   ` let uy=select(y-1u,${u(height-1)},y==0u);let dy=select(y+1u,0u,y==${u(height-1)});`,
   ` let l=src[y*${u(width)}+lx];let r=src[y*${u(width)}+rx];`,
   ` let u=src[uy*${u(width)}+x];let d=src[dy*${u(width)}+x];`);
 }else{
  lines.push(
   ' var l=f32(p.value);var r=f32(p.value);var u=f32(p.value);var d=f32(p.value);',
   ` if(x>0u){l=src[i-1u];}if(x+1u<${u(width)}){r=src[i+1u];}`,
   ` if(y>0u){u=src[i-${u(width)}];}if(y+1u<${u(height)}){d=src[i+${u(width)}];}`);
 }
 lines.push(' let lap=((l+r)+u)+d-4.0*c;dst[i]=c+p.alpha*lap;','}');
 return Object.freeze({width,height,boundary,source:lines.join('\n'),backend:'webgpu-f32',cells:width*height,
  requiredBytes:width*height*8,halo:{top:1,bottom:1,left:1,right:1}});
}

export async function runGpuHeatStencil2d(device,input,width,height,alpha,{steps=1,boundary='periodic',value=0}={}){
 const compiled=compileGpuHeatStencil2d(width,height,{boundary}),count=compiled.cells,bytes=count*4;
 if(!device?.queue||!device?.createBuffer||!device?.createShaderModule)throw new TypeError('WebGPU device required');
 if(!(input instanceof Float32Array)||input.length!==count||!input.every(Number.isFinite))throw new TypeError('WebGPU stencil input must be a finite Float32Array of the requested shape');
 if(!Number.isFinite(alpha)||alpha<=0||alpha>0.25||!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw new RangeError('Invalid diffusion parameters');
 if(!Number.isSafeInteger(steps)||steps<0||steps>1_000_000)throw new RangeError('steps must be an integer from 0 to 1,000,000');
 const usage=globalThis.GPUBufferUsage,mapMode=globalThis.GPUMapMode;
 if(!usage||!mapMode)throw new Error('WebGPU buffer constants unavailable');
 const groups=Math.ceil(count/64),limits=device.limits??{};
 if(bytes>(limits.maxBufferSize??Number.MAX_SAFE_INTEGER)||bytes>(limits.maxStorageBufferBindingSize??Number.MAX_SAFE_INTEGER))throw new RangeError('WebGPU stencil exceeds device buffer limits');
 if(groups>(limits.maxComputeWorkgroupsPerDimension??65535))throw new RangeError('WebGPU dispatch limit');
 const storage=usage.STORAGE|usage.COPY_SRC|usage.COPY_DST;
 const buffers=[];let scope=false;
 const started=performance.now();
 const allocate=(size,flags)=>{const b=device.createBuffer({size,usage:flags});buffers.push(b);return b;};
 try{
  scope=typeof device.pushErrorScope==='function'&&typeof device.popErrorScope==='function';
  if(scope)device.pushErrorScope('validation');
  const a=allocate(bytes,storage),b=allocate(bytes,storage);
  const params=allocate(16,usage.UNIFORM|usage.COPY_DST);
  device.queue.writeBuffer(a,0,input);
  const words=new ArrayBuffer(16),view=new DataView(words);
  view.setUint32(0,width,true);view.setUint32(4,height,true);
  view.setFloat32(8,Math.fround(alpha),true);view.setFloat32(12,Math.fround(value),true);
  device.queue.writeBuffer(params,0,words);
  const {pipeline,compileMs,cacheHit}=await getPipeline(device,compiled.source);
  const runStarted=performance.now();
  const makeBindGroup=(src,dst)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
   {binding:0,resource:{buffer:src}},{binding:1,resource:{buffer:dst}},{binding:2,resource:{buffer:params}}
  ]});
  const ab=makeBindGroup(a,b),ba=makeBindGroup(b,a);
  if(steps){
   const enc=device.createCommandEncoder(),pass=enc.beginComputePass();pass.setPipeline(pipeline);
   for(let i=0;i<steps;i++){pass.setBindGroup(0,i%2?ba:ab);pass.dispatchWorkgroups(groups);}
   pass.end();device.queue.submit([enc.finish()]);
  }
  const resultBuffer=steps%2?b:a;
  const staging=allocate(bytes,usage.MAP_READ|usage.COPY_DST);
  const enc=device.createCommandEncoder();enc.copyBufferToBuffer(resultBuffer,0,staging,0,bytes);device.queue.submit([enc.finish()]);
  if(scope){const error=await device.popErrorScope();scope=false;if(error)throw new Error(error.message);}
  await staging.mapAsync(mapMode.READ);
  const result=new Float32Array(staging.getMappedRange().slice(0));staging.unmap();
  if(!result.every(Number.isFinite))throw new RangeError('Non-finite WebGPU stencil result');
  return Object.freeze({data:result,shape:Object.freeze([height,width]),backend:'webgpu-f32',steps,boundary,
   compileMs,runMs:performance.now()-runStarted,totalMs:performance.now()-started,cacheHit});
 }finally{
  if(scope)try{await device.popErrorScope();}catch{}
  for(const buffer of buffers)try{buffer.destroy();}catch{}
 }
}
