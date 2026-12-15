// SPDX-License-Identifier: GPL-3.0-only
// S3b: Help/Reference tab DOM. Controlled by the trusted Studio shell;
// only the existing read-only renderHelp callback gets invoked.
export function createHelpTabView(tab, pane, view, {createElement, renderHelp}) {
  const controls = createElement('div'); controls.className='docs-controls';
  const reference = createElement('button'); reference.type='button'; reference.textContent='Reference';
  const handbook = createElement('button'); handbook.type='button'; handbook.textContent='Handbook (online)';
  const search = createElement('input'); search.type='search'; search.className='docs-search';
  search.placeholder='Funktionen und Infixe suchen';
  search.setAttribute('aria-label','Funktionen suchen');
  const refFilter=createElement('select');refFilter.setAttribute('aria-label','Reference category');
  for(const [value,name] of [['all','All'],['functions','Functions & libraries'],['operators','FJ@nice & infixes']]){
    const opt=createElement('option');opt.value=value;opt.textContent=name;refFilter.append(opt);
  }
  refFilter.value='all';
  const body=createElement('article'); body.className='help-body';
  controls.append(reference,handbook,search,refFilter);pane.append(controls,body);
  Object.assign(view,{search,body,reference,handbook,refFilter});
  reference.addEventListener('click',()=>{tab.handbook=false;renderHelp(tab);});
  handbook.addEventListener('click',()=>{tab.handbook=true;renderHelp(tab);});
  search.addEventListener('input',()=>renderHelp(tab));
  refFilter.addEventListener('change',()=>renderHelp(tab));
  renderHelp(tab);
  return view;
}
