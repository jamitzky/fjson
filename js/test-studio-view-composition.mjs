import assert from 'node:assert/strict';
import { createTabViewShell, renderSpecialTabView } from '../studio/view-shell.mjs';
import { createHelpTabView } from '../studio/help-tab-view.mjs';

function element(tag) {
  const events=new Map(), attrs=new Map();
  return {
    tag, events, attrs, dataset:{}, children:[], className:'', textContent:'',
    append(...items){this.children.push(...items);},
    setAttribute(name,val){attrs.set(name,val);},
    addEventListener(name,fn){events.set(name,fn);},
    dispatch(name){events.get(name)?.();}
  };
}
const focused=[];
const createElement=element;
const normal={id:7,kind:'code',language:'nice',label:'Code'};
const view=createTabViewShell(normal,{createElement,tabType:tab=>tab.language,focusTab:tab=>focused.push(tab)});
assert.equal(normal.view,view);
assert.equal(view.pane.tag,'section');
assert.equal(view.pane.className,'editor-pane');
assert.equal(view.pane.dataset.tabId,'7');
assert.equal(view.pane.dataset.type,'nice');
assert.deepEqual(view.pane.children.map(x=>x.tag),['div']);
assert.equal(view.title.className,'editor-title');
assert.equal(view.hint.className,'editor-hint');
view.pane.dispatch('focusin');
view.pane.dispatch('pointerdown');
assert.deepEqual(focused,[normal,normal]);

const calls=[];
const handlers={
 workspace:()=>calls.push('workspace'),
 appManager:()=>calls.push('appManager'),
 handbookGallery:()=>calls.push('handbookGallery'),
 jDiffusion:()=>calls.push('jDiffusion'),
 jPde:(_tab,_pane,equation)=>calls.push('jPde:'+equation),
 userApp:()=>calls.push('userApp'),
 fjsonApp:()=>calls.push('fjsonApp'),
 appSource:(source,lang)=>{calls.push('source:'+source+':'+lang);return element('details');},
 agent:()=>calls.push('agent'),
 llm:()=>calls.push('llm')
};
function app(id,extra={}){return {kind:'app',app:{id,...extra}};}
for(const [id,expected] of [
 ['workspace','workspace'],['app-manager','appManager'],
 ['handbook-gallery','handbookGallery'],['j-diffusion-lab','jDiffusion'],
 ['j-pde-burgers','jPde:burgers'],['unregistered','fjsonApp']
]){
 calls.length=0;
 const pane=element('section');
 assert.equal(renderSpecialTabView(app(id),pane,handlers),true);
 assert.deepEqual(calls,[expected]);
}
calls.length=0;
const src=app('custom',{user:true,source:'code',language:'fjscript'});
const srcPane=element('section');
renderSpecialTabView(src,srcPane,handlers);
assert.deepEqual(calls,['userApp','source:code:fjscript']);
assert.equal(srcPane.children[0].tag,'details');
calls.length=0;
renderSpecialTabView(app('function-explorer',{source:'code'}),element('section'),handlers);
assert.deepEqual(calls,['fjsonApp'],'function explorer source is not appended');
calls.length=0;
assert.equal(renderSpecialTabView({kind:'agent'},element('section'),handlers),true);
assert.equal(renderSpecialTabView({kind:'llm'},element('section'),handlers),true);
assert.equal(renderSpecialTabView({kind:'docs'},element('section'),handlers),false);
assert.deepEqual(calls,['agent','llm']);

const pane=element('section'),docs={kind:'docs',handbook:false},docsView={};
let renders=0;
createHelpTabView(docs,pane,docsView,{createElement,renderHelp:tab=>{assert.equal(tab,docs);renders++;}});
assert.equal(renders,1);
assert.deepEqual(pane.children.map(x=>x.tag),['div','article']);
assert.deepEqual(pane.children[0].children.map(x=>x.tag),['button','button','input','select']);
assert.equal(docsView.refFilter.value,'all');
assert.deepEqual(docsView.refFilter.children.map(x=>x.value),['all','functions','operators']);
assert.equal(docsView.search.attrs.get('aria-label'),'Funktionen suchen');
docsView.handbook.dispatch('click');
assert.equal(docs.handbook,true);
docsView.reference.dispatch('click');
assert.equal(docs.handbook,false);
docsView.search.dispatch('input');
docsView.refFilter.dispatch('change');
assert.equal(renders,5);
console.log('S3b view composition: tab shell, feature dispatch, docs DOM and event hooks passed');
