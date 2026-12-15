import assert from 'node:assert/strict';
import {
  createSessionRecoveryStore, makeRecoverySnapshot, parseRecoverySnapshot
} from '../studio/session-recovery.mjs';

const code={kind:'code',language:'nice',fileType:'fjnice',label:'Science',
  filename:'science.fjnice',workspacePath:'examples/science.fjnice',
  workspacePrevious:'old code',content:'x -> x * x',dirty:true,id:9,
  llm:{secret:'do not persist'},apiKey:'private'};
const data={kind:'data',language:'json',fileType:'fjdata',label:'Data',
  content:'{"answer":42}',dirty:false,id:10};
const unrelated={kind:'llm',content:'private prompt',label:'LLM'};
const snapshot=makeRecoverySnapshot([code,unrelated,data],code);
assert.equal(snapshot.version,1);
assert.equal(snapshot.activeIndex,0);
assert.equal(snapshot.tabs.length,2);
assert.equal(snapshot.tabs[0].originalPath,'examples/science.fjnice');
assert.equal(snapshot.tabs[0].dirty,true);
assert.equal(snapshot.tabs[1].dirty,false);
assert.equal(snapshot.tabs[1].language,'json');
assert.equal(JSON.stringify(snapshot).includes('old code'),false,'no previous workspace contents');
assert.equal(JSON.stringify(snapshot).includes('do not persist'),false,'never persist arbitrary runtime fields');
assert.equal(JSON.stringify(snapshot).includes('private prompt'),false);
assert.equal(JSON.stringify(snapshot).includes('private'),false);
assert.deepEqual(parseRecoverySnapshot(JSON.stringify(snapshot)),snapshot);
assert.equal(makeRecoverySnapshot([unrelated],unrelated).activeIndex,-1);

const raw=JSON.stringify(snapshot);
for(const value of [
 '{"version":2,"tabs":[],"activeIndex":-1}',
 JSON.stringify({...snapshot,activeIndex:99}),
 JSON.stringify({...snapshot,tabs:[{...snapshot.tabs[0],language:'ruby'}]}),
 JSON.stringify({...snapshot,tabs:[{...snapshot.tabs[0],kind:'agent'}]}),
 JSON.stringify({...snapshot,tabs:[{...snapshot.tabs[0],content:23}]}),
 JSON.stringify({...snapshot,tabs:[{...snapshot.tabs[0],dirty:'yes'}]}),
 JSON.stringify({...snapshot,tabs:[{...snapshot.tabs[0],label:'a'.repeat(121)}]}),
 '{ broken JSON'
])assert.throws(()=>parseRecoverySnapshot(value));
assert.throws(()=>makeRecoverySnapshot([{...code,content:'x'.repeat(32769)}],code),/Recovery limit/);
assert.throws(()=>makeRecoverySnapshot(Array.from({length:25},(_,id)=>({...code,id})),null),/Recovery limit/);
assert.throws(()=>parseRecoverySnapshot(' '.repeat(262145)),/Invalid recovery snapshot/);

const disk=new Map();
const storage={
 getItem:key=>disk.get(key)??null,
 setItem:(key,value)=>disk.set(key,value),
 removeItem:key=>disk.delete(key)
};
const store=createSessionRecoveryStore({storage});
assert(Object.isFrozen(store));
assert.equal(store.load(),null);
assert.equal(store.save([code,data],data),2);
const restored=store.load();
assert.equal(restored.activeIndex,1);
assert.equal(restored.tabs[0].label,'Science');
assert.equal(restored.tabs[1].content,'{"answer":42}');
assert.equal(disk.size,1,'no extra keys or automatic preference pollution');
store.clear();
assert.equal(store.load(),null);
const denied=createSessionRecoveryStore({storage:{
 getItem(){throw Error('Storage disabled');},
 setItem(){throw Error('Storage disabled');},
 removeItem(){throw Error('Storage disabled');}
}});
assert.throws(()=>denied.save([code],code),/Storage disabled/);
assert.throws(()=>denied.load(),/Storage disabled/);
assert.throws(()=>denied.clear(),/Storage disabled/);
console.log('S3c session recovery: explicit snapshots, bounded validation, privacy, version, restore and delete passed');
