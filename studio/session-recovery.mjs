// SPDX-License-Identifier: GPL-3.0-only
// S3c: deliberately opt-in recovery snapshots. Source code is never copied
// into the automatic preferences store, and snapshots are never auto-restored.
const KEY='fjson-studio-session-recovery-v1';
const MAX_TABS=24,MAX_FILE=32768,MAX_TOTAL=262144;

function sourceTab(tab) {
  return tab && ['code','data'].includes(tab.kind);
}
function boundedString(value,max) {
  return typeof value==='string' && value.length<=max;
}
export function makeRecoverySnapshot(tabs,active) {
  const editors=tabs.filter(sourceTab);
  if(editors.length>MAX_TABS)throw Error('Recovery limit: at most 24 editor tabs');
  const records=editors.map(tab=>{
    if(!boundedString(tab.content,MAX_FILE))throw Error('Recovery limit: editor content exceeds 32 Ki characters');
    const language=tab.kind==='data'?'json':tab.language;
    if(!['json','nice','script'].includes(language))throw Error('Unsupported recovery language');
    return {
      kind:tab.kind,language,
      fileType:boundedString(tab.fileType,16)?tab.fileType:null,
      label:boundedString(tab.label,120)?tab.label:'Recovered',
      filename:boundedString(tab.filename,160)?tab.filename:null,
      originalPath:boundedString(tab.workspacePath,240)?tab.workspacePath:null,
      content:tab.content,
      dirty:!!tab.dirty
    };
  });
  const result={version:1,activeIndex:editors.indexOf(active),tabs:records};
  if(JSON.stringify(result).length>MAX_TOTAL)throw Error('Recovery limit: snapshot exceeds 256 Ki characters');
  return result;
}
export function parseRecoverySnapshot(raw) {
  if(typeof raw!=='string'||raw.length>MAX_TOTAL)throw Error('Invalid recovery snapshot');
  const data=JSON.parse(raw);
  if(!data||data.version!==1||!Array.isArray(data.tabs)||
     data.tabs.length>MAX_TABS||!Number.isInteger(data.activeIndex)||
     data.activeIndex<(-1)||data.activeIndex>=data.tabs.length)
    throw Error('Unsupported recovery snapshot');
  for(const tab of data.tabs) {
    if(!tab||!['code','data'].includes(tab.kind)||
       !['json','nice','script'].includes(tab.language)||
       (tab.kind==='data'&&tab.language!=='json')||
       !boundedString(tab.content,MAX_FILE)||
       !boundedString(tab.label,120)||
       !(tab.filename===null||boundedString(tab.filename,160))||
       !(tab.originalPath===null||boundedString(tab.originalPath,240))||
       !(tab.fileType===null||boundedString(tab.fileType,16))||
       typeof tab.dirty!=='boolean')throw Error('Invalid recovery tab');
  }
  return data;
}
export function createSessionRecoveryStore({storage}) {
  function save(tabs,active) {
    const snapshot=makeRecoverySnapshot(tabs,active);
    const raw=JSON.stringify(snapshot);
    if(!storage?.setItem)throw Error('Recovery storage unavailable');
    storage.setItem(KEY,raw);
    return snapshot.tabs.length;
  }
  function load() {
    if(!storage?.getItem)throw Error('Recovery storage unavailable');
    const raw=storage.getItem(KEY);
    return raw===null?null:parseRecoverySnapshot(raw);
  }
  function clear() {
    if(!storage?.removeItem)throw Error('Recovery storage unavailable');
    storage.removeItem(KEY);
  }
  return Object.freeze({save,load,clear});
}
