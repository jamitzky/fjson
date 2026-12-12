import test from 'node:test';
import assert from 'node:assert/strict';
import {
 tensorSize,tensorStrides,inferShape,tensorFromNested,makeTensor,
 tensorTranspose,tensorContiguous,tensorReshape,broadcastShape,arrayPlan
} from '../compiler/array/tensor-ir.mjs';

test('tensor descriptors preserve type, shape and row-major strides',()=>{
 const a=tensorFromNested([[1,2,3],[4,5,6]]);
 assert.deepEqual(a.shape,[2,3]);
 assert.deepEqual(a.strides,[3,1]);
 assert.equal(a.rank,2);
 assert.equal(a.dtype,'f64');
 assert.equal(a.size,6);
 assert.deepEqual(Array.from(a.data),[1,2,3,4,5,6]);
 assert.deepEqual(inferShape([[],[]]),[2,0]);
 assert.deepEqual(tensorStrides([2,3,4]),[12,4,1]);
 assert.equal(tensorSize([]),1);
});
test('transpose produces a zero-copy view; materialization is correct',()=>{
 const a=tensorFromNested([[1,2,3],[4,5,6]]);
 const b=tensorTranspose(a);
 assert.equal(b.data,a.data);
 assert.deepEqual(b.shape,[3,2]);
 assert.deepEqual(b.strides,[1,3]);
 assert.deepEqual(Array.from(tensorContiguous(b).data),[1,4,2,5,3,6]);
 const c=tensorReshape(b,[6]);
 assert.deepEqual(Array.from(c.data),[1,4,2,5,3,6]);
 assert.deepEqual(tensorReshape(a,[3,2]).strides,[2,1]);
});
test('broadcast shapes and parallelism plans',()=>{
 assert.deepEqual(broadcastShape([5,1,7],[1,3,7]),[5,3,7]);
 assert.deepEqual(broadcastShape([0,3],[1,3]),[0,3]);
 assert.deepEqual(arrayPlan('map',[tensorFromNested([[1,2],[3,4]])]).shape,[2,2]);
 const a=tensorFromNested([1,2]),b=tensorFromNested([3,4,5]);
 assert.deepEqual(arrayPlan('outer',[a,b]).shape,[2,3]);
 assert.equal(arrayPlan('reduce',[a]).parallelism,'tree-reduction');
 assert.equal(arrayPlan('scan',[a]).parallelism,'prefix-dependency');
 assert.equal(arrayPlan('stencil',[a]).parallelism,'halo-dependent');
});
test('malformed, cyclic and oversized data are rejected',()=>{
 assert.throws(()=>inferShape([[1,2],[3]]),/Ragged/);
 assert.throws(()=>inferShape([1,Infinity]),/finite/);
 const cyclic=[];cyclic.push(cyclic);
 assert.throws(()=>inferShape(cyclic),/Cyclic/);
 assert.throws(()=>tensorFromNested([1.2,3],'i32'),/i32/);
 assert.throws(()=>tensorFromNested([1e39],'f32'),/overflow/);
 assert.throws(()=>tensorSize([4000,4000]),/4 million/);
 assert.throws(()=>broadcastShape([3,2],[4,2]),/Incompatible/);
 assert.throws(()=>tensorTranspose(tensorFromNested([[1,2]]),[0,0]),/permutation/);
 assert.throws(()=>makeTensor(new Float64Array(2),[3]),/storage/);
 assert.throws(()=>tensorReshape(tensorFromNested([1,2]),[3]),/element count/);
});
