import assert from 'node:assert/strict';
import {workspaceParts,createWorkspaceService} from '../studio/workspace-service.mjs';

assert.deepEqual(workspaceParts('',true),[]);
assert.deepEqual(workspaceParts('folder/test.fjnice'),['folder','test.fjnice']);
for (const bad of ['', '/root', 'a//b', '../escape', 'a/../b', 'a/./b', 'a\\b', 'x'.repeat(241)])
 assert.throws(()=>workspaceParts(bad),/Invalid workspace path/);
assert.throws(()=>workspaceParts(Array.from({length:13},()=> 'a').join('/')),/Invalid workspace path/);

function missing(){const error=new Error('not found');error.name='NotFoundError';throw error;}
function directory(){
 const children=new Map();
 return {
  kind:'directory',
  async getDirectoryHandle(name,{create=false}={}){
   let child=children.get(name);
   if(!child){if(!create)missing();child=directory();children.set(name,child);}
   if(child.kind!=='directory')throw Error('type mismatch');
   return child;
  },
  async getFileHandle(name,{create=false}={}){
   let child=children.get(name);
   if(!child){if(!create)missing();child=file();children.set(name,child);}
   if(child.kind!=='file')throw Error('type mismatch');
   return child;
  },
  async removeEntry(name){if(!children.delete(name))missing();},
  async *entries(){yield* children;}
 };
}
function file(){
 let contents='';
 return {
  kind:'file',
  async getFile(){const value=contents;return {size:new TextEncoder().encode(value).length,lastModified:12345,text:async()=>value};},
  async createWritable(){
    let pending=null;
    return {
      async write(text){pending=text;},
      async close(){contents=pending;},
      async abort(){pending=null;}
    };
  }
 };
}
const opfs=directory();
let directoryCalls=0;
const service=createWorkspaceService({getDirectory:async()=>{directoryCalls++;return opfs;}});
assert(Object.isFrozen(service));
await service.workspaceMkdir('science');
await service.workspaceWrite('science/test.fjson','{"answer":42}');
assert.equal(await service.workspaceRead('science/test.fjson'),'{"answer":42}');
assert.deepEqual(await service.workspaceList('science'),[{name:'test.fjson',kind:'file',size:13,lastModified:12345}]);
await assert.rejects(()=>service.workspaceWrite('science/test.fjson','overwrite'),/File exists or changed/);
await assert.rejects(()=>service.workspaceWrite('science/test.fjson','overwrite','outdated'),/File exists or changed/);
await service.workspaceWrite('science/test.fjson','ok','{"answer":42}');
assert.equal(await service.workspaceRead('science/test.fjson'),'ok');
await assert.rejects(()=>service.workspaceWrite('science/missing.fjson','x','expected'),/File no longer exists/);
await assert.rejects(()=>service.workspaceWrite('science/big.fjson','a'.repeat(65537)),/Workspace text exceeds/);
await assert.rejects(()=>service.workspaceWrite('science/big.fjson','é'.repeat(32769)),/Workspace text exceeds/);
await assert.rejects(()=>service.workspaceWrite('science/test.fjson','x',42),/Expected previous content/);
await service.workspaceDelete('science/test.fjson');
assert.deepEqual(await service.workspaceList('science'),[]);
await assert.rejects(()=>service.workspaceRead('science/test.fjson'),/not found/);
assert(directoryCalls>0);
await assert.rejects(()=>createWorkspaceService({getDirectory:null}).workspaceList(),/OPFS unavailable/);

const isolated=createWorkspaceService({getDirectory:async()=>directory()});
await isolated.workspaceMkdir('independent');
await assert.rejects(()=>isolated.workspaceRead('science/test.fjson'),/not found/);
console.log('S3c workspace OPFS: paths, sandbox tree, read/write/list/delete, conflicts and size limits passed');
