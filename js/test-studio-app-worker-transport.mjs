import assert from 'node:assert/strict';
import {createStudioAppWorker,createAppWorkerTransport} from '../studio/app-worker-transport.mjs';

const workers=[];
class FakeWorker {
  constructor(url,options){this.url=url;this.options=options;this.messages=[];this.terminated=false;workers.push(this);}
  postMessage(message){this.messages.push(message);}
  terminate(){this.terminated=true;}
  reply(data){this.onmessage?.({data});}
  fail(message){this.onerror?.({message});}
}
let revoked=[],created=[];
const factory={
  WorkerCtor:FakeWorker,inlineSource:'self.onmessage=()=>{};',
  createBlobUrl:()=>{created.push('blob:mock');return 'blob:mock';},
  revokeBlobUrl:url=>revoked.push(url),
  BlobCtor:Blob,moduleUrl:'file:///app-worker.mjs'
};
const offline=createStudioAppWorker(factory);
assert.equal(offline.url,'blob:mock');
assert.deepEqual(revoked,['blob:mock'],'blob URLs revoked after construction');
assert.equal(created.length,1);
const modular=createStudioAppWorker({...factory,inlineSource:undefined});
assert.equal(modular.url,'file:///app-worker.mjs');
assert.deepEqual(modular.options,{type:'module'});
assert.throws(()=>createStudioAppWorker({...factory,WorkerCtor:null}),/Web Worker unavailable/);
class BrokenWorker {constructor(){throw Error('constructor fails');}}
assert.throws(()=>createStudioAppWorker({...factory,WorkerCtor:BrokenWorker}),/constructor fails/);
assert.equal(revoked.length,2,'blob URL is revoked even when constructor throws');

const timeline=[],callbacks=new Map();
let timerId=0;
const clock={
  setTimer:(fn,ms)=>{assert.equal(ms,10000);const id=++timerId;callbacks.set(id,fn);return id;},
  clearTimer:id=>callbacks.delete(id),
  fire:id=>{const callback=callbacks.get(id);if(callback)callback();}
};
const transport=createAppWorkerTransport({
  createWorker:()=>new FakeWorker('worker'),
  onBusy:()=>timeline.push('busy'),
  onIdle:()=>timeline.push('idle'),
  onResult:message=>timeline.push('result:'+JSON.stringify(message.tree??message.error)),
  onStop:message=>timeline.push('stop:'+message),
  ...clock
});
assert(Object.isFrozen(transport));
assert.equal(transport.send({kind:'event'}),false,'cannot send before start');
assert.equal(transport.start({kind:'init',source:'1',language:'nice'}),true);
assert.equal(transport.isPending(),true);
assert.equal(transport.isActive(),true);
const worker=workers.at(-1);
assert.deepEqual(worker.messages,[{kind:'init',source:'1',language:'nice',id:1}]);
assert.equal(transport.send({kind:'event'}),false,'only one request in flight');
worker.reply({id:42,tree:{type:'text',text:'stale'}});
assert.equal(transport.isPending(),true,'ignore wrong request id');
worker.reply(null);
assert.equal(transport.isPending(),true,'ignore malformed message without current id');
worker.reply({id:1,tree:{type:'text',text:'ready'}});
assert.equal(transport.isPending(),false);
assert(timeline.includes('result:{"type":"text","text":"ready"}'));
assert.equal(callbacks.size,0,'timer cleaned on completion');

assert.equal(transport.send({kind:'event',event:{action:'x'}}),true);
assert.equal(worker.messages[1].id,2);
worker.reply({id:2,error:'App validation failed'});
assert(timeline.includes('result:"App validation failed"'));
assert.equal(transport.isPending(),false);
assert.equal(transport.send({kind:'event',event:{action:'y'}}),true);
worker.reply({id:3,invalid:'missing tree/error'});
assert.equal(transport.isActive(),false);
assert(worker.terminated);
assert(timeline.includes('stop:Invalid app worker response'));

assert.equal(transport.start({kind:'init'}),true);
const second=workers.at(-1);
second.reply({id:4,tree:{type:'text',text:'running'}});
transport.send({kind:'event'});
assert.equal(transport.isPending(),true);
const pendingTimer=timerId;
clock.fire(pendingTimer);
assert.equal(transport.isActive(),false);
assert(second.terminated);
assert(timeline.includes('stop:Computation timed out; restart app to continue'));
second.reply({id:5,tree:{type:'text',text:'late'}});
assert.equal(transport.isPending(),false);
const resultCount=timeline.filter(x=>x.startsWith('result:')).length;

assert.equal(transport.start({kind:'init'}),true);
const third=workers.at(-1);
third.fail('worker crashed');
assert(third.terminated);
assert(timeline.includes('stop:App worker failed: worker crashed'));
transport.close();
assert.equal(transport.isDisposed(),true);
assert.equal(transport.start({kind:'init'}),false);
assert.equal(transport.send({kind:'event'}),false);
assert.equal(timeline.filter(x=>x.startsWith('result:')).length,resultCount,'closed worker cannot update view');

const messages=[];
const throwing=createAppWorkerTransport({
  createWorker:()=>{throw Error('no worker');},
  onBusy:()=>{},onIdle:()=>{},onResult:()=>{},
  onStop:message=>messages.push(message),...clock
});
assert.equal(throwing.start({kind:'init'}),false);
assert.deepEqual(messages,['no worker']);

const failedPost=new FakeWorker('post-error');
failedPost.postMessage=()=>{throw Error('clone failed');};
const bad=createAppWorkerTransport({
  createWorker:()=>failedPost,onBusy:()=>{},onIdle:()=>{},
  onResult:()=>{},onStop:message=>messages.push(message),...clock
});
assert.equal(bad.start({kind:'init'}),true);
assert(failedPost.terminated);
assert(messages.includes('clone failed'));
console.log('S3c worker transport: offline/modular factory, sequencing, timeout, errors, lifecycle and stale replies passed');
