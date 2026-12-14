import assert from 'node:assert/strict';
import { createLowerPaneController } from '../studio/lower-pane-controller.mjs';
import { lowerPaneSelection } from '../studio/layout-model.mjs';

function el(id) {
  const events=new Map(), attr=new Map(), classes=new Set(), css=new Map();
  return {
    id, events, attr, css, style:{setProperty:(name,value)=>css.set(name,value)},
    classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name)},
    children:[], hidden:false, draggable:false, focused:false, tabIndex:0,
    addEventListener:(name,fn)=>events.set(name,fn),
    setAttribute:(name,value)=>attr.set(name,value),
    getAttribute:name=>attr.get(name),
    getBoundingClientRect:()=>({left:0,width:100}),
    focus(){this.focused=true;},
    dispatch(name,fields={}){events.get(name)?.(fields);}
  };
}
const buttons=['results','info','html'].map(name=>el('lower-'+name));
const strip=el('lower-tabs');
strip.children=buttons;
strip.insertBefore=(from,to)=>{
  strip.children.splice(strip.children.indexOf(from),1);
  const i=to?strip.children.indexOf(to):-1;
  strip.children.splice(i<0?strip.children.length:i,0,from);
};
for(const button of buttons)Object.defineProperty(button,'nextSibling',{get:()=>strip.children[strip.children.indexOf(button)+1]??null});
const store=new Map([['lower-tabs',strip],['results-grid',el('results-grid')]]);
const ids={results:'output-pane',info:'definitions-pane',html:'html-pane'};
for(const [i,name] of ['results','info','html'].entries()){
  store.set('lower-'+name,buttons[i]);
  store.set(ids[name],el(ids[name]));
}
let selected='results', paneCount=2;
const byId=id=>store.get(id);
const controller=createLowerPaneController({byId,computeSelection:lowerPaneSelection,onSelect:name=>{selected=name;}});
assert(Object.isFrozen(controller));
controller.bind(()=>paneCount);
controller.select('results',paneCount);
assert.equal(selected,'results');
assert.equal(byId('output-pane').hidden,false);
assert.equal(byId('definitions-pane').hidden,false);
assert.equal(byId('html-pane').hidden,true);
assert.equal(byId('results-grid').css.get('--lower-pane-count'),'2');
assert.equal(byId('lower-results').getAttribute('aria-selected'),'true');
assert.equal(byId('lower-info').tabIndex,-1);

let prevented=0;
byId('lower-results').dispatch('keydown',{key:'ArrowRight',preventDefault:()=>prevented++});
assert.equal(selected,'info');
assert(byId('lower-info').focused);
assert.equal(prevented,1);
byId('lower-info').dispatch('keydown',{key:'End',preventDefault:()=>prevented++});
assert.equal(selected,'html');
assert.equal(byId('output-pane').hidden,true);
assert.equal(byId('html-pane').hidden,false);
paneCount=3;
byId('lower-results').dispatch('click');
assert.equal(selected,'results');
assert.equal(byId('html-pane').hidden,false);
assert.equal(byId('results-grid').css.get('--lower-pane-count'),'3');

const transfer={value:null,setData(_type,v){this.value=v;},getData(){return this.value;}};
byId('lower-results').dispatch('dragstart',{dataTransfer:transfer});
let blocked=0;
byId('lower-html').dispatch('dragover',{preventDefault:()=>blocked++});
assert.equal(blocked,1);
byId('lower-html').dispatch('drop',{clientX:150,dataTransfer:transfer,preventDefault:()=>blocked++});
assert.deepEqual(controller.names(),['info','html','results']);
assert.equal(selected,'results','reorder keeps current selected pane');
byId('lower-results').dispatch('dragend');
assert.equal(byId('lower-results').classList.contains('dragging'),false);
assert.equal(byId('lower-results').getAttribute('aria-selected'),'true');
console.log('S3b lower pane: selection, ARIA, keyboard, layout count and drag order passed');
