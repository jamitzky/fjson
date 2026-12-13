import test from 'node:test';
import assert from 'node:assert/strict';
import {compileGpuHeatStencil2d,runGpuHeatStencil2d} from '../compiler/wasm/stencil-gpu.mjs';

test('WGSL heat stencil is shape-specialized for periodic and Dirichlet boundaries',()=>{
 for(const boundary of ['periodic','dirichlet']){
  const kernel=compileGpuHeatStencil2d(11,7,{boundary});
  assert.equal(kernel.backend,'webgpu-f32');
  assert.equal(kernel.cells,77);
  assert.equal(kernel.requiredBytes,616);
  assert.match(kernel.source,/@compute @workgroup_size\(64\)/);
  assert.match(kernel.source,/dst\[i\]=c\+p\.alpha\*lap/);
  if(boundary==='periodic')assert.match(kernel.source,/select\(x-1u,10u,x==0u\)/);
  else assert.match(kernel.source,/if\(x>0u\)/);
 }
});

test('WGSL heat stencil rejects unsafe dimensions and boundary modes',()=>{
 assert.throws(()=>compileGpuHeatStencil2d(2,3),/3x3/);
 assert.throws(()=>compileGpuHeatStencil2d(1001,1001),/million/);
 assert.throws(()=>compileGpuHeatStencil2d(3,3,{boundary:'reflect'}),/boundary/);
});

test('WebGPU runner validates input, shape, step count and coefficients before dispatch',async()=>{
 const device={queue:{},createBuffer(){throw Error('should not allocate');},createShaderModule(){}};
 await assert.rejects(runGpuHeatStencil2d(device,new Float32Array(8),3,3,.1),/Float32Array/);
 await assert.rejects(runGpuHeatStencil2d(device,new Float32Array(9),3,3,0),/diffusion parameters/);
 await assert.rejects(runGpuHeatStencil2d(device,new Float32Array(9),3,3,.1,{steps:-1}),/steps/);
});
