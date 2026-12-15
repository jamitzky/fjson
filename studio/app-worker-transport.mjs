// SPDX-License-Identifier: GPL-3.0-only
// S3c: privileged App Worker transport, constructed by the trusted Studio.
// Never pass this controller, the Worker factory or host capabilities to Apps.

// The offline single-file build supplies the worker source as a string.
// Browser Studio loads the same protocol as a module worker.
export function createStudioAppWorker({WorkerCtor,inlineSource,createBlobUrl,revokeBlobUrl,BlobCtor,moduleUrl}) {
  if(typeof WorkerCtor!=='function') throw Error('Web Worker unavailable');
  if(typeof inlineSource==='string') {
    const url=createBlobUrl(new BlobCtor([inlineSource],{type:'text/javascript'}));
    try { return new WorkerCtor(url); }
    finally { revokeBlobUrl(url); }
  }
  return new WorkerCtor(moduleUrl,{type:'module'});
}

export function createAppWorkerTransport({
  createWorker, onBusy, onIdle, onResult, onStop,
  setTimer, clearTimer, timeoutMs=10000
}) {
  let worker=null, pending=false, serial=0, timeout=null, disposed=false;
  const finish=()=>{
    if(timeout!==null)clearTimer(timeout);
    timeout=null;
    pending=false;
    onIdle();
  };
  const stop=message=>{
    finish();
    worker?.terminate();
    worker=null;
    onStop(message);
  };
  const close=()=>{disposed=true;stop('Closed');};
  const send=message=>{
    if(!worker||pending||disposed)return false;
    pending=true;
    const id=++serial;
    onBusy();
    timeout=setTimer(()=>stop('Computation timed out; restart app to continue'),timeoutMs);
    try { worker.postMessage({...message,id}); }
    catch(error) {stop(error.message);}
    return true;
  };
  const start=(message)=>{
    if(disposed)return false;
    try {
      worker=createWorker();
      const active=worker;
      worker.onmessage=({data})=>{
        if(disposed||worker!==active||!pending)return;
        // Never allow late, stale or malformed messages to update an active view.
        if(!data||typeof data!=='object'||data.id!==serial)return;
        if(!Object.hasOwn(data,'tree')&&typeof data.error!=='string') {
          stop('Invalid app worker response');
          return;
        }
        finish();
        try { onResult(data); }
        catch(error) {stop(error.message);}
      };
      worker.onerror=event=>{
        if(worker===active)stop('App worker failed: '+(event.message||'unknown error'));
      };
      send(message);
      return true;
    } catch(error) {
      stop(error.message);
      return false;
    }
  };
  return Object.freeze({
    start, send, stop, close,
    isActive:()=>worker!==null,
    isPending:()=>pending,
    isDisposed:()=>disposed
  });
}
