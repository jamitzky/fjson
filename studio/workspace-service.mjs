// SPDX-License-Identifier: GPL-3.0-only
// S3c: trusted-browser OPFS workspace service. No app/runtime host bindings.
// All writes remain confined to the fjson-workspace subtree. Keep workspace
// paths, size limits and optimistic-write behavior unchanged.
export function workspaceParts(path,root=false){
 if(root&&path==='')return [];
 if(typeof path!=='string'||path.length>240)throw Error('Invalid workspace path');
 const parts=path.split('/');
 if(parts.length>12||parts.some(p=>!p||p==='.'||p==='..'||!(/^[a-zA-Z0-9_][a-zA-Z0-9_. -]{0,79}$/.test(p))))throw Error('Invalid workspace path');
 return parts;
}

export function createWorkspaceService({getDirectory}) {
async function workspaceDirectory(path='',create=false){
 const parts=workspaceParts(path,true);
 if(typeof getDirectory!=='function')throw Error('OPFS unavailable; use a supported secure browser origin');
 let root;try{root=await getDirectory();}catch(e){throw Error('OPFS unavailable on this origin: '+e.message);}
 let dir=await root.getDirectoryHandle('fjson-workspace',{create:true});
 for(const p of parts)dir=await dir.getDirectoryHandle(p,{create});
 return dir;
}
async function workspaceList(path=''){
 const dir=await workspaceDirectory(path),items=[];
 for await(const [name,handle] of dir.entries()){
   if(items.length>=256)throw Error('Directory listing exceeds 256 entries');
   if(handle.kind==='file'){const file=await handle.getFile();items.push({name,kind:handle.kind,size:file.size,lastModified:file.lastModified});}
   else items.push({name,kind:handle.kind});
 }
 return items.sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name));
}
async function workspaceRead(path){
 const parts=workspaceParts(path),name=parts.pop(),dir=await workspaceDirectory(parts.join('/'));
 const file=await (await dir.getFileHandle(name)).getFile();
 if(file.size>65536)throw Error('Workspace file exceeds 64 KiB');
 return await file.text();
}
async function workspaceReadBinary(path,maxBytes=4194304){
 const parts=workspaceParts(path),name=parts.pop(),dir=await workspaceDirectory(parts.join('/'));
 const file=await (await dir.getFileHandle(name)).getFile();
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>4194304||file.size>maxBytes)throw Error('Workspace binary exceeds limit');
 return new Uint8Array(await file.arrayBuffer());
}
let workspaceWriting=false;
async function workspaceWrite(path,content,previous=null){
 const parts=workspaceParts(path),name=parts.pop();
 if(typeof content!=='string'||new TextEncoder().encode(content).length>65536)throw Error('Workspace text exceeds 64 KiB');
 if(previous!==null&&typeof previous!=='string')throw Error('Expected previous content or null');
 if(workspaceWriting)throw Error('Workspace write already in progress');workspaceWriting=true;
 try{
   const dir=await workspaceDirectory(parts.join('/'));
   let h;try{h=await dir.getFileHandle(name);}catch(e){if(e.name!=='NotFoundError')throw e;}
   if(h){if(previous===null||await workspaceRead(path)!==previous)throw Error('File exists or changed; read before replacing');}
   else{if(previous!==null)throw Error('File no longer exists');h=await dir.getFileHandle(name,{create:true});}
   const w=await h.createWritable();try{await w.write(content);await w.close();}catch(e){try{await w.abort();}catch{}throw e;}
 }finally{workspaceWriting=false;}
 return {path,saved:true};
}
async function workspaceWriteBinary(path,bytes){
 const parts=workspaceParts(path),name=parts.pop();
 if(!/\.(db|sqlite|sqlite3)$/i.test(name)||!(bytes instanceof Uint8Array)||bytes.length>4194304||
    new TextDecoder().decode(bytes.subarray(0,16))!=='SQLite format 3\0')throw Error('Expected SQLite database up to 4 MiB');
 if(workspaceWriting)throw Error('Workspace write already in progress');workspaceWriting=true;
 try{
   const dir=await workspaceDirectory(parts.join('/'));
   try{await dir.getFileHandle(name);throw Error('File already exists');}catch(e){if(e.name!=='NotFoundError')throw e;}
   const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();
   try{await w.write(bytes);await w.close();}catch(e){try{await w.abort();}catch{}throw e;}
 }finally{workspaceWriting=false;}
 return {path,saved:true};
}
async function workspaceMkdir(path){workspaceParts(path);await workspaceDirectory(path,true);return {path,created:true};}
async function workspaceDelete(path){const parts=workspaceParts(path),name=parts.pop(),dir=await workspaceDirectory(parts.join('/'));await dir.removeEntry(name);return {path,deleted:true};}

 return Object.freeze({workspaceDirectory,workspaceList,workspaceRead,workspaceReadBinary,workspaceWriteBinary,workspaceWrite,workspaceMkdir,workspaceDelete});
}
