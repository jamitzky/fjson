import assert from 'node:assert/strict';
import {createWorkspaceExplorer} from '../studio/workspace-explorer.mjs';

function node(tag) {
  const events=new Map(),attrs=new Map(),css=new Map();
  return {
    tag,events,attrs,children:[],dataset:{},style:{setProperty:(name,value)=>css.set(name,value)},
    className:'',textContent:'',value:'',placeholder:'',disabled:false,files:[],
    setAttribute:(name,value)=>attrs.set(name,value),
    addEventListener:(name,fn)=>events.set(name,fn),
    append(...children){this.children.push(...children);},
    replaceChildren(...children){this.children=[...children];},
    click(){events.get('click')?.({stopPropagation(){}});},
    fire(type){events.get(type)?.({stopPropagation(){}});}
  };
}
const flatten=root=>[root,...root.children.flatMap(flatten)];
const find=(root,predicate)=>flatten(root).find(predicate);
const buttons=(root,label)=>flatten(root).filter(x=>x.tag==='button'&&x.textContent===label);
const tick=async()=>{await new Promise(resolve=>setImmediate(resolve));await new Promise(resolve=>setImmediate(resolve));};
const entries=new Map([
 ['src', {kind:'directory'}],
 ['src/hello.fjnice',{kind:'file',content:'1 + 2',lastModified:1234}],
 ['example.fjson',{kind:'file',content:'["@plus", 1, 2]',lastModified:5678}]
]);
const calls={opened:[],loaded:[],status:[],downloaded:[]};
function list(dir='') {
 const prefix=dir?dir+'/':'';
 return [...entries].filter(([p])=>p.startsWith(prefix)&&!p.slice(prefix.length).includes('/'))
  .map(([p,item])=>({name:p.slice(prefix.length),kind:item.kind,
    size:item.kind==='file'?new TextEncoder().encode(item.content).length:undefined,
    lastModified:item.lastModified}));
}
const io={
 workspaceList:async dir=>list(dir),
 workspaceRead:async path=>{if(!entries.has(path))throw Error('Missing file');return entries.get(path).content;},
 workspaceWrite:async(path,content,previous)=>{if(entries.has(path)&&previous===null)throw Error('File exists');entries.set(path,{kind:'file',content,lastModified:1});},
 workspaceMkdir:async path=>{entries.set(path,{kind:'directory'});},
 workspaceDelete:async path=>{entries.delete(path);},
 workspaceFileType:path=>path.endsWith('.fjson')?'fjson':path.endsWith('.fjdata')?'fjdata':'fjnice',
 openWorkspaceFile:async path=>calls.opened.push(path),
 loadWorkspaceIntoActive:async path=>calls.loaded.push(path),
 setStatus:message=>calls.status.push(message),
 isTabOpen:()=>true,
 confirmDelete:()=>true,
 downloadFile:(filename,contents)=>calls.downloaded.push([filename,contents])
};
const pane=node('section'),tab={view:{}};
createWorkspaceExplorer(tab,pane,{createElement:node,...io});
await tick();
assert.equal(pane.children[0].className,'help-body workspace-browser');
assert.equal(typeof tab.view.refreshWorkspace,'function');
let tree=find(pane,x=>x.className==='workspace-list');
assert(tree);
assert(buttons(tree,'src').length===1);
assert(buttons(tree,'example.fjson').length===1);
buttons(tree,'example.fjson')[0].click();
await tick();
assert.deepEqual(calls.opened,['example.fjson']);
buttons(tree,'Copy')[0].click();
await tick();
assert(calls.status.includes('Copied example.fjson'));
buttons(pane,'Paste here')[0].click();
await tick();
assert(entries.has('example copy.fjson'));
tree=find(pane,x=>x.className==='workspace-list');
buttons(tree,'Download')[0].click();
await tick();
assert.equal(calls.downloaded.length,1);
assert.equal(calls.downloaded[0][0],'example.fjson');
buttons(tree,'Load')[0].click();
await tick();
assert.deepEqual(calls.loaded,['example.fjson']);
const filter=find(pane,x=>x.attrs.get('aria-label')==='Filter workspace files');
filter.value='hello';filter.fire('input');
await tick();
tree=find(pane,x=>x.className==='workspace-list');
assert(buttons(tree,'src').length===1,'folder retained for matching descendant');
assert(buttons(tree,'example.fjson').length===0,'nonmatching file hidden');
const rootFolder=buttons(tree,'src')[0];
rootFolder.click();
await tick();
tree=find(pane,x=>x.className==='workspace-list');
assert(buttons(tree,'hello.fjnice').length===1);
filter.value='';filter.fire('input');await tick();
const fileName=find(pane,x=>x.attrs.get('aria-label')==='Workspace name');
const newType=find(pane,x=>x.attrs.get('aria-label')==='New file type');
fileName.value='data.fjdata';newType.value='.fjdata';
buttons(pane,'New file')[0].click();await tick();
assert(entries.has('src/data.fjdata'),'new files created in active folder');
const folderName=find(pane,x=>x.attrs.get('aria-label')==='Workspace name');
folderName.value='sub';
buttons(pane,'New folder')[0].click();await tick();
assert(entries.has('src/sub'));
const after=find(pane,x=>x.className==='workspace-list');
const targetRow=find(after,x=>x.className==='workspace-row'&&x.children.some(child=>child.tag==='button'&&child.textContent==='example.fjson'));
assert(targetRow,'target file row must be visible');
buttons(targetRow,'Delete')[0].click();await tick();
assert.equal(entries.has('example.fjson'),false);
await tab.view.refreshWorkspace();await tick();
assert.equal(find(pane,x=>x.className==='workspace-list')?.tag,'div');
console.log('S3c Workspace explorer: tree, search, open/load, copy/paste, download, create and delete passed');
