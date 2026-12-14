import assert from 'node:assert/strict';
import {
  lowerPaneSelection, clampPaneCount, paneColumns, resizedPaneWeights
} from '../studio/layout-model.mjs';

const names=['results','info','html'];
assert.deepEqual(lowerPaneSelection(names,'info',1),{selected:'info',count:1,visible:['info']});
assert.deepEqual(lowerPaneSelection(names,'html',2),{selected:'html',count:2,visible:['info','html']});
assert.deepEqual(lowerPaneSelection(names,'results',2),{selected:'results',count:2,visible:['results','info']});
assert.deepEqual(lowerPaneSelection(names,'missing',3),{selected:'results',count:3,visible:names});
assert.deepEqual(lowerPaneSelection(['results'],'html',2),{selected:'results',count:1,visible:['results']});

assert.equal(clampPaneCount('4',12),4);
assert.equal(clampPaneCount(-1,12),1);
assert.equal(clampPaneCount('bad',12),1);
assert.equal(clampPaneCount(99,3),3);
assert.equal(clampPaneCount(2.9,12),2);
assert.equal(paneColumns(0),'minmax(0,1fr)');
assert.equal(paneColumns(1),'minmax(0,1fr)');
assert.equal(paneColumns(2,[.3,.7]),'minmax(0,0.3fr) 7px minmax(0,0.7fr)');

const initial=[.4,.6];
const resized=resizedPaneWeights(2,0,45,907,initial);
assert.deepEqual(initial,[.4,.6], 'pointer drag must not mutate saved initial weights');
assert(Math.abs(resized[0]-.45)<1e-12);
assert(Math.abs(resized[1]-.55)<1e-12);
assert(Math.abs(resized.reduce((a,b)=>a+b,0)-1)<1e-12);
assert.deepEqual(resizedPaneWeights(3,0,0,1000,[.2,.3,.5]),[.2,.3,.5]);
const bounded=resizedPaneWeights(3,0,1e9,1000,[.2,.3,.5]);
assert(Math.abs(bounded[0]-(.5-140/(1000-14)))<1e-12);
assert(Math.abs(bounded[1]-140/(1000-14))<1e-12);
assert.equal(bounded[2],.5);
assert.equal(resizedPaneWeights(2,1,1,1000),null);
assert.equal(resizedPaneWeights(2,-1,1,1000),null);
assert.equal(resizedPaneWeights(2,0,1,7),null);
console.log('S3b layout geometry: lower tabs, pane widths and drag limits passed');
