import assert from 'node:assert/strict';
import {
 workspaceFileType,workspaceTabType,workspaceFilename,workspaceExtension,
 workspacePathWithExtension,serializeWorkspaceTab,associateWorkspaceTab,
 createWorkspaceDocumentService
} from '../studio/workspace-documents.mjs';

for (const [path,type] of [
 ['a.fjapp','fjapp'],['a.fjdata','fjdata'],['a.json','fjdata'],
 ['a.fjnice','fjnice'],['a.fjn','fjnice'],
 ['a.fjson','fjson'],['a.fjson.json','fjson'],
 ['folder/OTHER.FJSON','fjson'],['untyped','fjnice']
])assert.equal(workspaceFileType(path),type,path);
assert.equal(workspaceTabType('a.fjdata'),'data');
assert.equal(workspaceTabType('a.fjapp'),'code');
assert.equal(workspaceFilename('science/example.fjson'),'example.fjson');
assert.equal(workspaceExtension('fjapp'),'.fjapp');
assert.equal(workspaceExtension('fjdata'),'.fjdata');
assert.equal(workspaceExtension('fjnice'),'.fjnice');
assert.equal(workspaceExtension('fjson'),'.fjson');
assert.equal(workspacePathWithExtension('science/test','.fjnice'),'science/test.fjnice');
assert.equal(workspacePathWithExtension('test.fjson','.fjnice'),'test.fjson');

const docs=new Map([
 ['code.fjson','["@plus",1,2]'],
 ['nice.fjnice','1 + 2'],
 ['data.fjdata','{"answer":42}'],
 ['custom.fjapp',JSON.stringify({format:'fjson.app',version:1,language:'nice',source:'1 + 2'})]
]);
const actions=[];
const service=createWorkspaceDocumentService({
 workspaceRead:async path=>{if(!docs.has(path))throw Error('Missing file');return docs.get(path);},
 parseJson:raw=>JSON.parse(raw),
 compileUserApp:(raw,language)=>actions.push(['app',raw,language]),
 compileLanguage:(type,raw,options)=>actions.push(['compile',type,raw,options.operators]),
 dialectOperators:()=>({test:1})
});
assert(Object.isFrozen(service));
const code=await service.readWorkspaceDocument('code.fjson');
assert.deepEqual({content:code.content,kind:code.kind,language:code.language,fileType:code.fileType},
 {content:'["@plus",1,2]',kind:'code',language:'json',fileType:'fjson'});
assert.equal(code.raw,docs.get('code.fjson'));
const nice=await service.readWorkspaceDocument('nice.fjnice');
assert.equal(nice.language,'nice');
const data=await service.readWorkspaceDocument('data.fjdata');
assert.equal(data.kind,'data');
assert.equal(data.content,docs.get('data.fjdata'));
const app=await service.readWorkspaceDocument('custom.fjapp');
assert.equal(app.fileType,'fjapp');
assert.equal(app.kind,'code');
assert.equal(app.content,'1 + 2');
assert.equal(app.language,'nice');
assert(actions.some(x=>x[0]==='app'&&x[2]==='nice'));
assert.equal(actions.filter(x=>x[0]==='compile').length,2);

const badApp=JSON.stringify({format:'fjson.app',version:2,language:'nice',source:'1+2'});
docs.set('invalid.fjapp',badApp);
await assert.rejects(()=>service.readWorkspaceDocument('invalid.fjapp'),/Invalid .fjapp document/);
docs.set('invalid.fjdata','not json');
await assert.rejects(()=>service.readWorkspaceDocument('invalid.fjdata'),SyntaxError);

const tab={id:1,dirty:true,module:'j'};
const attached=associateWorkspaceTab(tab,'examples/hello.fjnice',nice);
assert.equal(attached,tab);
assert.equal(tab.label,'hello.fjnice');
assert.equal(tab.filename,'hello.fjnice');
assert.equal(tab.workspacePath,'examples/hello.fjnice');
assert.equal(tab.workspacePrevious,nice.raw);
assert.equal(tab.module,'j','opening a new tab does not need to reset module');
associateWorkspaceTab(tab,'code.fjson',code,{resetModule:true});
assert.equal(tab.module,null);
assert.equal(tab.dirty,false);

assert.equal(serializeWorkspaceTab({fileType:'fjson',content:'123'}),'123');
assert.equal(serializeWorkspaceTab({fileType:'fjdata',content:'{}'}),'{}');
const encoded=serializeWorkspaceTab({fileType:'fjapp',language:'nice',content:'x + 1'});
assert.deepEqual(JSON.parse(encoded),{format:'fjson.app',version:1,language:'nice',source:'x + 1'});
console.log('S3c Workspace documents: type dispatch, validation, app codec, tab association, saving and extensions passed');
