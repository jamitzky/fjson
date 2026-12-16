// SPDX-License-Identifier: GPL-3.0-only
// S3c: trusted Workspace explorer view. Storage and host actions are injected;
// no OPFS, global application state, privileged API or interpreter handles
// are exported to user-authored FJSON Apps or Workers.
export function createWorkspaceExplorer(tab,pane,{
  createElement, workspaceList, workspaceRead, workspaceReadBinary, workspaceWrite, workspaceWriteBinary,
  workspaceMkdir, workspaceDelete, workspaceFileType,
  openWorkspaceFile, loadWorkspaceIntoActive, setStatus,
  isTabOpen, confirmDelete, downloadFile
}){
 const root=createElement('article');root.className='help-body workspace-browser';
 const heading=createElement('h3');heading.textContent='Workspace';
 const current=createElement('p');current.className='workspace-breadcrumb';
 const list=createElement('div');list.className='workspace-list';const status=createElement('p');
 status.dataset.workspace='status';status.setAttribute('role','status');
 const name=createElement('input');name.placeholder='Name';name.setAttribute('aria-label','Workspace name');
 const search=createElement('input');search.placeholder='Filter';search.setAttribute('aria-label','Filter workspace files');search.type='search';
 const upload=createElement('input');upload.type='file';upload.className='sr-only';upload.setAttribute('aria-label','Upload workspace file');
 const type=createElement('select');type.setAttribute('aria-label','New file type');for(const [v,label] of [['.fjnice','FJ@nice (.fjnice)'],['.fjson','FJSON (.fjson)'],['.fjdata','JSON data (.fjdata)'],['.fjapp','FJSON app (.fjapp)']]){const o=createElement('option');o.value=v;o.textContent=label;type.append(o);}
 const btn=(label,fn,cls='')=>{const b=createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.addEventListener('click',e=>{e.stopPropagation();act(fn);});return b;};
 let path='',revision=0,copied=null;const expanded=new Set(),pasteButtons=[];
 const act=async fn=>{try{status.textContent='';await fn();}catch(e){status.textContent=e.message;}};
 const join=(dir,n)=>dir?dir+'/'+n:n;
 const updateCurrent=()=>{current.textContent='Folder: /'+path;};
 const newPath=()=>{const value=name.value.trim();if(!value)throw Error('Enter a file or folder name.');return join(path,value);};
 const fileSize=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(1)} MB`;
 const download=(filename,content)=>downloadFile(filename,content);
 const copyName=async(dir,original)=>{const entries=await workspaceList(dir),names=new Set(entries.map(x=>x.name));if(!names.has(original))return original;const dot=original.lastIndexOf('.'),stem=dot>0?original.slice(0,dot):original,ext=dot>0?original.slice(dot):'';let candidate=stem+' copy'+ext,n=2;while(names.has(candidate))candidate=`${stem} copy ${n++}${ext}`;return candidate;};
 let refresh;
 const drawDirectory=async(dir,container,depth=0)=>{
   const items=await workspaceList(dir),query=search.value.trim().toLowerCase();
   for(const item of items){
     const full=join(dir,item.name),matches=!query||item.name.toLowerCase().includes(query);
     let descendantMatch=false;
     if(query&&item.kind==='directory')descendantMatch=await directoryContains(full,query);
     if(query&&!matches&&!descendantMatch)continue;
     const row=createElement('div');row.className='workspace-row';row.style.setProperty('--tree-depth',String(depth));
     const icon=createElement('span');icon.className='workspace-icon';icon.textContent=item.kind==='directory'?'▸':({fjapp:'▧',fjdata:'▦',fjson:'{}',fjnice:'λ'}[workspaceFileType(item.name)]??'·');
     if(item.kind==='directory'){
       const isExpanded=expanded.has(full)||(query&&descendantMatch);
       const toggle=btn(isExpanded?'▾':'▸',async()=>{if(expanded.has(full))expanded.delete(full);else expanded.add(full);await refresh();},'workspace-toggle');
       const label=btn(item.name,async()=>{path=full;updateCurrent();if(!expanded.has(full))expanded.add(full);await refresh();},'workspace-name');
       const meta=createElement('span');meta.className='workspace-meta';meta.textContent='Folder';
       const paste=btn('Paste',async()=>{if(!copied)throw Error('Copy a file first.');const target=join(full,await copyName(full,copied.name));await workspaceWrite(target,copied.content,null);await refresh();},'workspace-action');paste.disabled=!copied;pasteButtons.push(paste);
       row.append(toggle,icon,label,meta,createElement('span'),paste);container.append(row);
       if(isExpanded){const child=createElement('div');child.className='workspace-children';container.append(child);await drawDirectory(full,child,depth+1);}
     }else{
       const binary=/\.(db|sqlite|sqlite3)$/i.test(item.name);
       const label=btn(item.name,async()=>binary?setStatus('SQLite database · use Agent resource policy'):openWorkspaceFile(full),'workspace-name'),date=createElement('span'),size=createElement('span');
       date.className='workspace-meta';date.textContent=new Date(item.lastModified).toLocaleString();size.className='workspace-meta';size.textContent=fileSize(item.size);
       const openActive=btn('Load',async()=>loadWorkspaceIntoActive(full),'workspace-action');
       const copy=btn('Copy',async()=>{copied={name:item.name,content:await workspaceRead(full)};for(const b of pasteButtons)b.disabled=false;setStatus(`Copied ${item.name}`);},'workspace-action');
       const get=btn('Download',async()=>download(item.name,binary?await workspaceReadBinary(full):await workspaceRead(full)),'workspace-action');
       const remove=btn('Delete',async()=>{if(confirmDelete&&!confirmDelete(`Delete ${full}?`))return;await workspaceDelete(full);await refresh();},'workspace-action');
       if(binary){openActive.disabled=true;copy.disabled=true;}
       row.append(createElement('span'),icon,label,date,size,openActive,copy,get,remove);container.append(row);
     }
   }
 };
 const directoryContains=async(dir,query)=>{for(const item of await workspaceList(dir)){if(item.name.toLowerCase().includes(query))return true;if(item.kind==='directory'&&await directoryContains(join(dir,item.name),query))return true;}return false;};
 refresh=async()=>{const token=++revision;pasteButtons.length=0;updateCurrent();list.replaceChildren();await drawDirectory('',list);if(token!==revision||!isTabOpen(tab))return;};
 search.addEventListener('input',()=>act(refresh));
 upload.addEventListener('change',()=>act(async()=>{const file=upload.files?.[0];if(!file)return;if(/\.(db|sqlite|sqlite3)$/i.test(file.name)){if(file.size>4194304)throw Error('SQLite database exceeds 4 MiB');await workspaceWriteBinary(join(path,file.name),new Uint8Array(await file.arrayBuffer()));}else{if(file.size>65536)throw Error('Workspace file exceeds 64 KiB');await workspaceWrite(join(path,file.name),await file.text(),null);}upload.value='';await refresh();}));
 root.append(heading,current,search,name,type,btn('New file',async()=>{let file=name.value.trim();if(!file)throw Error('Enter a file name.');if(!/\.[a-z0-9]+$/i.test(file))file+=type.value;const appSource=JSON.stringify({id:'example-app',name:'Example app',version:'1.0',permissions:[],initialState:0,view:['@function',['@state'],{type:'column',children:[{type:'text',text:'Hello from FJSON Studio'}]}],update:['@function',['@state','@event'],['@get','@event','value']]},null,2);const initial=type.value==='.fjapp'?JSON.stringify({format:'fjson.app',version:1,language:'json',source:appSource},null,2):'';await workspaceWrite(join(path,file),initial,null);name.value='';await refresh();}),btn('New folder',async()=>{await workspaceMkdir(newPath());name.value='';expanded.add(path);await refresh();}),btn('Upload',()=>upload.click()),btn('Paste here',async()=>{if(!copied)throw Error('Copy a file first.');await workspaceWrite(join(path,await copyName(path,copied.name)),copied.content,null);await refresh();},'workspace-paste'),btn('Refresh',refresh),upload,list,status);pane.append(root);act(refresh);
 tab.view.refreshWorkspace=()=>act(refresh);
}
