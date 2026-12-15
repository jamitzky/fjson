// SPDX-License-Identifier: GPL-3.0-only
// S3b/S5: trusted App Manager presentation. Persistence, installation,
// editor access and registry changes remain with injected Studio callbacks.
export function createAppManagerView(tab, pane, {
  createElement, listApps, sourceDetails, openApp, editApp, exportApp,
  removeApp, isBusy
}) {
  const root=createElement('article');root.className='help-body';
  const heading=createElement('h3');heading.textContent='Installed applications';
  const list=createElement('div'),status=createElement('p');
  status.dataset.appManager='status';
  root.append(heading,list,status);pane.append(root);
  const btn=(name,fn)=>{
    const b=createElement('button');b.type='button';b.textContent=name;
    b.addEventListener('click',fn);return b;
  };
  const refresh=()=>{
    list.replaceChildren();
    for(const app of listApps()){
      if(!app.user)continue;
      const row=createElement('section'),title=createElement('p');
      title.textContent=app.name+' · '+app.version+' · '+(app.persisted?'OPFS':'session');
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
