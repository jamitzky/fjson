// SPDX-License-Identifier: GPL-3.0-only
// S3b/S5: trusted App Manager presentation. Persistence, installation,
// editor access and registry changes remain with injected Studio callbacks.
export function createAppManagerView(tab, pane, {
  createElement, listApps, sourceDetails, openApp, editApp, exportApp,
  removeApp, isBusy, inspectPackage, installPackage, packageMaxBytes
}) {
  const root=createElement('article');root.className='help-body';
  const heading=createElement('h3');heading.textContent='Installed applications';
  const list=createElement('div'),status=createElement('p');
  status.dataset.appManager='status';
  const imports=createElement('section'),importTitle=createElement('h3');
  importTitle.textContent='Import local app package';
  const file=createElement('input');file.type='file';file.accept='.fjpkg,application/json';
  file.setAttribute('aria-label','Select local FJSON package');
  const preview=createElement('div'),importStatus=createElement('p');
  importStatus.setAttribute('role','status');
  let candidate=null,selection=0;
  const install=createElement('button');install.type='button';install.textContent='Install reviewed package';install.disabled=true;
  file.addEventListener('change',async()=>{
    const current=++selection;candidate=null;install.disabled=true;preview.replaceChildren();
    const selected=file.files[0];if(!selected)return;
    importStatus.textContent='Checking package…';
    try{
      if(selected.size>packageMaxBytes)throw Error('Package exceeds size limit');
      const result=await inspectPackage(new Uint8Array(await selected.arrayBuffer()));
      if(current!==selection)return;
      candidate=result.raw;
      const title=createElement('p'),details=createElement('details'),summary=createElement('summary'),source=createElement('pre');
      title.textContent=result.manifest.id+' · '+result.manifest.version+' · local file · SHA-256 verified · no permissions';
      summary.textContent='Review source';source.textContent=result.document.source;
      details.append(summary,source);preview.append(title,details);
      importStatus.textContent='Review the source before installing.';install.disabled=false;
    }catch(error){if(current===selection)importStatus.textContent='Package rejected: '+error.message;}
  });
  install.addEventListener('click',async()=>{
    if(!candidate||isBusy())return;
    file.disabled=install.disabled=true;
    try{
      const result=await installPackage(candidate);
      importStatus.textContent=result.persisted?'Installed in OPFS.':'Installed for this session only.';
      candidate=null;file.value='';preview.replaceChildren();
    }catch(error){importStatus.textContent='Not installed: '+error.message;install.disabled=false;}
    finally{file.disabled=false;}
  });
  imports.append(importTitle,file,preview,install,importStatus);
  root.append(imports,heading,list,status);pane.append(root);
  const btn=(name,fn)=>{
    const b=createElement('button');b.type='button';b.textContent=name;
    b.addEventListener('click',fn);return b;
  };
  const refresh=()=>{
    list.replaceChildren();
    for(const app of listApps()){
      if(!app.user)continue;
      const row=createElement('section'),title=createElement('p');
      title.textContent=app.name+' · '+app.version+' · '+(app.persisted?'OPFS':'session')+(app.extensionPackage?' · local package':'');
      row.append(
        title,sourceDetails(app.source,app.language),
        btn('Open',()=>openApp(app)),
        btn('Edit source',()=>editApp(app)),
        btn('Export',()=>exportApp(app))
      );
      const remove=btn('Remove…',()=>{
        remove.disabled=true;
        const confirm=btn('Confirm removal',async()=>{
          if(isBusy())return;
          confirm.disabled=true;
          try {
            const removed=await removeApp(app);
            if(!removed){confirm.disabled=false;return;}
            status.textContent='Removed '+app.name+'; open instances are unchanged';
          } catch(error) {
            status.textContent=error.message;
            confirm.disabled=false;
          }
        });
        row.append(confirm,btn('Cancel',refresh));
      });
      row.append(remove);list.append(row);
    }
    if(!list.children.length){
      const empty=createElement('p');
      empty.textContent='No user apps installed';
      list.append(empty);
    }
  };
  tab.view.refreshApps=refresh;
  refresh();
  return {refresh,root,status};
}
