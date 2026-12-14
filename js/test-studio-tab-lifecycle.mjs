import assert from 'node:assert/strict';
import {
  prioritizeTab, visibleTabSelection, closeTabSelection, reorderTab
} from '../studio/tab-lifecycle.mjs';

const [a,b,c,d] = [1,2,3,4].map(id=>({id}));
const original=[a,b,c,d];
assert.deepEqual(prioritizeTab([],null),[]);
assert.deepEqual(prioritizeTab([b,c,a],a),[a,b,c]);
assert.deepEqual(prioritizeTab([b,a,b],b),[b,a]);
assert.deepEqual(visibleTabSelection(original,b,[d,a,b],2),[b,d]);
assert.deepEqual(visibleTabSelection(original,null,[],2),[a,b]);
assert.deepEqual(visibleTabSelection(original,c,[d,a],3),[a,c,d]);
assert.deepEqual(visibleTabSelection(original,c,[d,a],0),[]);
assert.deepEqual(visibleTabSelection([],null,[],3),[]);

const selected=closeTabSelection(original,[c,b,a],b,b);
assert.deepEqual(selected.remaining,[a,c,d]);
assert.deepEqual(selected.recency,[c,a]);
assert.equal(selected.nextActive,c);
assert.equal(selected.activeClosed,true);
assert.deepEqual(original,[a,b,c,d], 'close selection must not mutate owned tabs');
const end=closeTabSelection(original,[b,d],b,d);
assert.equal(end.nextActive,b);
assert.equal(end.activeClosed,false);
const last=closeTabSelection([a],[a],a,a);
assert.equal(last.nextActive,null);
assert.deepEqual(last.remaining,[]);
assert.equal(closeTabSelection(original,[],a,{id:5}),null);

const ordered=[a,b,c,d];
assert.equal(reorderTab(ordered,1,d,true),true);
assert.deepEqual(ordered,[b,c,d,a]);
assert.equal(reorderTab(ordered,4,b,false),true);
assert.deepEqual(ordered,[d,b,c,a]);
assert.equal(reorderTab(ordered,2,b,false),false,'self drop is a no-op');
assert.equal(reorderTab(ordered,999,a,true),false);
assert.deepEqual(ordered,[d,b,c,a]);
console.log('S3a tab lifecycle: activation, close, visibility and drag-reorder passed');
