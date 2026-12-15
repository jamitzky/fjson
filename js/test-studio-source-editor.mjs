import assert from 'node:assert/strict';
import { createSourceEditorView } from '../studio/source-editor.mjs';

function el(tag) {
 const events=new Map(),attrs=new Map();
 return {
  tag,events,attrs,children:[],className:'',value:'',selectionStart:0,selectionEnd:0,spellcheck:true,
  setAttribute:(name,val)=>attrs.set(name,val),
  addEventListener:(name,fn)=>events.set(name,fn),
  append(...children){this.children.push(...children);},
  dispatch(name,fields={}){events.get(name)?.(fields);},
  dispatchEvent(event){events.get(event.type)?.(event);return true;},
  setRangeText(replacement,start,end){
   this.value=this.value.slice(0,start)+replacement+this.value.slice(end);
   this.selectionStart=start+replacement.length;
   this.selectionEnd=this.selectionStart;
  }
 };
}
const records={focused:0,updated:0,rendered:0,ran:0,saved:0,dialect:0};
const pane=el('section');pane.append(el('header'));
const tab={kind:'code',language:'nice',label:'My Code',content:'foo \\alpha',dirty:false};
const view={pane};
const returned=createSourceEditorView({
 tab,pane,view,createElement:el,niceCompletions:new Map([['alpha','α']]),
 makeDialectControls:()=>{records.dialect++;},
 updateCode:()=>records.updated++,focusTab:()=>records.focused++,
 renderTabs:()=>records.rendered++,runActive:()=>records.ran++,saveActive:()=>records.saved++
});
assert.equal(returned,view);
assert.equal(pane.children[1].className,'editor-wrap','editor remains second pane child');
assert.equal(view.source.tag,'textarea');
assert.equal(view.highlight.tag,'pre');
assert.equal(view.highlight.attrs.get('aria-hidden'),'true');
assert.equal(view.source.attrs.get('autocapitalize'),'off');
assert.equal(view.source.spellcheck,false);
assert.equal(records.dialect,1);
assert.equal(records.updated,1);
view.source.value='changed';view.source.dispatch('input');
assert.equal(tab.content,'changed');
assert.equal(tab.dirty,true);
assert.equal(records.rendered,1);
assert.equal(records.focused,1);
for(const event of ['scroll','click','keyup'])view.source.dispatch(event);
assert.equal(records.updated,5);
let prevented=0;
view.source.dispatch('keydown',{key:'Enter',ctrlKey:true,preventDefault:()=>prevented++});
view.source.dispatch('keydown',{key:'s',metaKey:true,preventDefault:()=>prevented++});
assert.equal(records.ran,1);
assert.equal(records.saved,1);
assert.equal(prevented,2);
view.source.value='foo \\alpha';
view.source.selectionStart=view.source.value.length;
view.source.selectionEnd=view.source.selectionStart;
view.source.dispatch('keydown',{key:'Tab',preventDefault:()=>prevented++});
assert.equal(view.source.value,'foo α');
assert.equal(tab.content,'foo α','completion sends input event');
assert.equal(prevented,3);
assert.equal(records.rendered,2);
const dataPane=el('section'),data={kind:'data',language:'json',label:'Data',content:'{}'};
const dataView={};
createSourceEditorView({
 tab:data,pane:dataPane,view:dataView,createElement:el,niceCompletions:new Map(),
 makeDialectControls:()=>{throw Error('must not render dialects for data');},
 updateCode:()=>{},focusTab:()=>{},renderTabs:()=>{},runActive:()=>{},saveActive:()=>{}
});
assert.equal(dataView.source.value,'{}');
console.log('S3b source editor: DOM placement, input, highlighting, shortcuts and completion passed');
