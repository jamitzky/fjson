// SPDX-License-Identifier: GPL-3.0-only
// Trusted Studio tabs for output views and independent terminal sessions.
export function createLowerPaneController({byId, computeSelection, onSelect, onCreate = () => {}, onClose = () => {},
  wireSplitter, readWeights, resizePair, applyWidths = () => {}}) {
  const panelIds = {results:'output-pane',info:'definitions-pane',html:'html-pane',terminal:'terminal-pane'};
  const labels = {results:'Results',info:'Info',html:'HTML',terminal:'Terminal'};
  const tabs = [];
  let selected = null, terminalNumber = 0, count = 1, dragged = null;
  let splitters = [], splitKey = '';
  const strip = () => byId('lower-tabs');
  const button = id => byId('lower-' + id);
  const panelId = tab => tab.kind === 'terminal' && tab.id !== 'terminal' ?
    'terminal-pane-' + tab.id.slice('terminal-'.length) : panelIds[tab.kind];
  function paint() {
    const current = tabs.find(t => t.id === selected);
    const layout = computeSelection(tabs.map(t=>t.id), selected, count);
    byId('results-grid').style.setProperty('--lower-pane-count', String(current ? layout.count : 1));
    for (const panelId of Object.values(panelIds)) byId(panelId).hidden = true;
    for (const tab of tabs) byId(panelId(tab)).hidden = true;
    for (const [index, id] of (current ? layout.visible : []).entries()) {
      const tab = tabs.find(t=>t.id===id);
      const pane = byId(panelId(tab));
      pane.hidden = false;
      pane.style.gridColumn = String(index * 2 + 1);
      pane.style.gridRow = '2';
      pane.setAttribute('aria-labelledby', 'lower-' + id);
    }
    const visible = current ? layout.visible : [];
    const key = visible.join(',');
    if(key!==splitKey){
      splitKey=key;
      for(const handle of splitters)handle.remove();
      splitters=[];
      for(let index=0;index<visible.length-1;index++){
        const handle=document.createElement('div');
        handle.className='vertical-splitter lower-splitter';
        handle.setAttribute('role','separator');
        handle.setAttribute('aria-orientation','vertical');
        handle.setAttribute('aria-label','Resize lower windows '+(index+1)+' / '+(index+2));
        handle.tabIndex=0;
        handle.style.gridColumn=String(index*2+2);
        handle.style.gridRow='2';
        handle.append(document.createElement('span'));
        byId('results-grid').append(handle);
        splitters.push(handle);
        wireSplitter?.(handle,()=>readWeights(visible.length),(delta,initial)=>resizePair(visible.length,index,delta,initial));
      }
    }
    applyWidths(Math.max(1,visible.length));
    byId('lower-empty').hidden = !!current;
    for (const t of tabs) {
      const b = button(t.id);
      b.setAttribute('aria-selected', String(t.id === selected));
      b.tabIndex = t.id === selected ? 0 : -1;
      b.parentElement.classList.toggle('active', t.id === selected);
    }
    onSelect(current?.kind ?? null, current?.id ?? null, visible);
  }
  function select(id, paneCount = count) {
    count = paneCount;
    if (!tabs.some(t => t.id === id)) {
      const existing = tabs.find(t => t.kind === id);
      if (existing) id = existing.id;
      else if (Object.hasOwn(panelIds, id)) return create(id, count);
      else return selected;
    }
    selected = id;
    paint();
    return selected;
  }
  function close(id) {
    const index = tabs.findIndex(t => t.id === id);
    if (index < 0) return;
    const [tab] = tabs.splice(index, 1);
    button(id).parentElement.remove();
    if(tab.kind==='terminal' && id!=='terminal')byId(panelId(tab)).remove();
    if(id==='terminal')byId(panelId(tab)).hidden=true;
    onClose(tab.kind, id);
    if (selected === id) selected = tabs[Math.min(index, tabs.length - 1)]?.id ?? null;
    paint();
  }
  function create(kind, paneCount = count, activate = true) {
    if (!Object.hasOwn(panelIds, kind)) return null;
    count = paneCount;
    const existing = tabs.find(t => t.kind === kind);
    if (existing && kind !== 'terminal') {
      if (activate) select(existing.id, count);
      return existing.id;
    }
    const number = kind === 'terminal' ? ++terminalNumber : 0;
    const id = number > 1 ? 'terminal-' + number : kind;
    const tab = {id, kind};
    tabs.push(tab);
    if(kind==='terminal' && id!=='terminal'){
      const pane=document.createElement('section');
      pane.id=panelId(tab);pane.className='output-pane terminal-pane';
      pane.hidden=true;pane.setAttribute('role','tabpanel');
      const body=document.createElement('div');
      body.id='terminal-body-'+id;body.className='terminal-body';
      pane.append(body);byId('results-grid').append(pane);
    }
    const slot = document.createElement('div');
    slot.className = 'tab-slot';
    slot.dataset.kind = kind;
    slot.draggable = true;
    const choose = document.createElement('button');
    choose.type = 'button'; choose.id = 'lower-' + id; choose.className = 'tab-select';
    choose.setAttribute('role','tab');
    choose.setAttribute('aria-controls',panelId(tab));
    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.textContent = ({results:'◇',info:'ⓘ',terminal:'›_',html:'⌘'})[kind];
    const label = number > 1 ? labels[kind] + ' ' + number : labels[kind];
    choose.append(icon, document.createTextNode(label));
    choose.onclick = () => select(id);
    choose.onkeydown = event => {
      const i = tabs.findIndex(t => t.id === id);
      const next = ({ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1})[event.key];
      if (next === undefined) return;
      event.preventDefault(); select(tabs[next].id); button(tabs[next].id).focus();
    };
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'tab-close'; x.textContent = '×';
    x.setAttribute('aria-label', label + ' schließen');
    x.onclick = () => close(id);
    slot.append(choose, x);
    slot.ondragstart = e => {dragged=id;slot.classList.add('dragging');e.dataTransfer?.setData('text/plain',id);};
    slot.ondragend = () => {dragged=null;slot.classList.remove('dragging');};
    slot.ondragover = e => {if(dragged && dragged!==id)e.preventDefault();};
    slot.ondrop = e => {
      e.preventDefault();
      const from=tabs.findIndex(t=>t.id===dragged), to=tabs.findIndex(t=>t.id===id);
      if(from<0 || from===to)return;
      const rect=slot.getBoundingClientRect(), after=e.clientX>rect.left+rect.width/2;
      const [moved]=tabs.splice(from,1);
      const target=tabs.findIndex(t=>t.id===id)+(after?1:0);
      tabs.splice(target,0,moved);
      // Reorder DOM to match the tab list.
      for(const t of tabs)strip().append(button(t.id).parentElement);
      paint();
    };
    strip().append(slot);
    onCreate(kind,id);
    if (activate) select(id,count);
    return id;
  }
  function bind(paneCount) {
    count=paneCount();
    for(const kind of ['results','info','terminal','html'])create(kind,count,false);
    select('results',count);
  }
  return Object.freeze({select, create, close, bind, names:()=>tabs.map(t=>t.id)});
}
