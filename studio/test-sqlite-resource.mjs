import assert from 'node:assert/strict';
import {initSqlJs,sqliteWasmBase64} from './vendor/sqljs.mjs';
import {validateSqlitePolicy,runSqliteQuery,createSqliteQuery,loadSqliteRuntime,sqliteRuntimeReady,SQLITE_RUNTIME_SHA256} from './sqlite-resource.mjs';
const SQL=await initSqlJs({wasmBinary:Buffer.from(sqliteWasmBase64,'base64')});
const policy={setupSql:'CREATE TABLE samples(x INTEGER); INSERT INTO samples VALUES(1),(2),(3);',
 queries:{above:'SELECT x FROM samples WHERE x > ? ORDER BY x',multiple:'SELECT 1; SELECT 2',mutate:'WITH a AS (SELECT 1) DELETE FROM samples RETURNING x'},maxRows:2};
assert.deepEqual(runSqliteQuery(SQL,policy,'above',[1],1024),{columns:['x'],rows:[[2],[3]]});
assert.throws(()=>runSqliteQuery(SQL,policy,'above',[0],1024),/row limit/);
assert.throws(()=>runSqliteQuery(SQL,policy,'above',[1],4),/response limit/);
assert.throws(()=>runSqliteQuery(SQL,policy,'multiple',[],1024),/one SQLite/);
assert.throws(()=>runSqliteQuery(SQL,policy,'mutate',[],1024));
assert.throws(()=>runSqliteQuery(SQL,policy,'other',[],1024),/not granted/);
assert.throws(()=>runSqliteQuery(SQL,policy,'above',[{}],1024),/parameters/);
assert.throws(()=>validateSqlitePolicy({...policy,databasePath:'../db'}));
assert.throws(()=>validateSqlitePolicy({...policy,databasePath:'data.db'}));
const db=new SQL.Database();db.exec(policy.setupSql);const bytes=db.export();db.close();
assert.deepEqual(runSqliteQuery(SQL,{databasePath:'data.db',queries:{q:'SELECT count(*) FROM samples'}},'q',[],1024,bytes).rows,[[3]]);
// Loading is explicit and the exact runtime bytes must match the pinned hash.
import {readFile as readRuntimeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const runtime=await readRuntimeFile(new URL('./vendor/sqljs.mjs',import.meta.url));
assert.equal(createHash('sha256').update(runtime).digest('hex'),SQLITE_RUNTIME_SHA256);
assert.equal(sqliteRuntimeReady(),false);
assert.throws(()=>createSqliteQuery(policy),/Load the optional SQLite/);
await assert.rejects(loadSqliteRuntime(new Uint8Array([1,2,3])),/integrity/);
assert.equal(sqliteRuntimeReady(),false);
await loadSqliteRuntime(runtime);
assert.equal(sqliteRuntimeReady(),true);
assert.equal(typeof createSqliteQuery(policy),'function');
// Exercise the verified-runtime query path with a browser Worker shim.
import {Worker as NodeWorker} from 'node:worker_threads';
import {resolveObjectURL} from 'node:buffer';
const previousWorker=globalThis.Worker;
globalThis.Worker=class {
  constructor(url) {
    this.stopped=false;
    resolveObjectURL(url).text().then(source=>{
      if(this.stopped)return;
      const shim="const {parentPort}=require('node:worker_threads');\n"+
        "global.self=global;global.location={href:'blob:sqlite-test'};global.WorkerGlobalScope=function(){};\n"+
        "global.postMessage=x=>parentPort.postMessage(x);\n"+
        "parentPort.on('message',data=>global.onmessage({data}));\n";
      this.worker=new NodeWorker(shim+source,{eval:true});
      this.worker.on('message',data=>this.onmessage?.({data}));
      this.worker.on('error',()=>this.onerror?.());
      if(this.pending!==undefined)this.worker.postMessage(this.pending);
    }).catch(()=>this.onerror?.());
  }
  postMessage(data){if(this.worker)this.worker.postMessage(data);else this.pending=data;}
  terminate(){this.stopped=true;this.worker?.terminate();}
};
try {
  const query=createSqliteQuery(policy);
  assert.deepEqual(await query('above',[1],1024),{columns:['x'],rows:[[2],[3]]});
  await assert.rejects(query('other',[],1024),/not granted/);
} finally {globalThis.Worker=previousWorker;}
console.log('SQLite resource tests passed');
// Exercise the same self-contained worker source used by the offline builder.
import {Worker} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {validateSqlitePolicy as validate,runSqliteQuery as run,sqliteWorkerMain} from './sqlite-resource.mjs';
const vendor=readFileSync(new URL('./vendor/sqljs.mjs',import.meta.url),'utf8').replace(/^export \{ initSqlJs, sqliteWasmBase64 \};\s*$/m,'');
const workerSource=vendor+'\n'+validate.toString()+'\n'+run.toString()+'\n'+sqliteWorkerMain.toString()+'\nsqliteWorkerMain(initSqlJs,sqliteWasmBase64);';
const shim=`const {parentPort}=require('node:worker_threads');
global.self=global;global.location={href:'blob:sqlite-test'};global.WorkerGlobalScope=function(){};
global.postMessage=x=>parentPort.postMessage(x);
parentPort.on('message',data=>global.onmessage({data}));\n`;
const worker=new Worker(shim+workerSource,{eval:true});
try{
  const result=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Worker timeout')),10000);
    worker.once('message',v=>{clearTimeout(timer);resolve(v);});
    worker.once('error',e=>{clearTimeout(timer);reject(e);});
    worker.postMessage({policy,name:'above',params:[2],maxBytes:1024});
  });
  assert.deepEqual(result,{result:{columns:['x'],rows:[[3]]}});
}finally{await worker.terminate();}
console.log('SQLite standalone worker source passed');
