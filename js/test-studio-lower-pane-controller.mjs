import assert from 'node:assert/strict';
import {createLowerPaneController} from '../studio/lower-pane-controller.mjs';
import {lowerPaneSelection,paneColumns,resizedPaneWeights} from '../studio/layout-model.mjs';
import {wireVerticalSplitter} from '../studio/layout-controller.mjs';

class Element {
  constructor(tag='div',id=''){
    this.tag=tag;this.id=id;this.children=[];this.attributes=new Map();this.events=new Map();this.css=new Map();
    this.style={setProperty:(k,v)=>this.css.set(k,v)};
    const classes=new Set();
    this.classList={add:k=>classes.add(k),remove:k=>classes.delete(k),
      toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k)};
    this.dataset={};
  }
  append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);}
  setAttribute(k,v){this.attributes.set(k,v);}
  getAttribute(k){return this.attributes.get(k);}
  addEventListener(k,fn){this.events.set(k,fn);}
  dispatch(k,e={}){(this.events.get(k)??this['on'+k])?.(e);}
  focus(){this.focused=true;}
}
const root=new Element();
for(const id of ['results-grid','lower-tabs','output-pane','definitions-pane','html-pane','terminal-pane','lower-empty'])
  root.append(new Element('div',id));
function find(node,id){if(node.id===id)return node;for(const child of node.children){const found=find(child,id);if(found)return found;}}
const byId=id=>find(root,id);
globalThis.document={createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element('#text'),{textContent:text})};
const weights=new Map();let selected, count=3;
const controller=createLowerPaneController({
  byId,computeSelection:lowerPaneSelection,onSelect:(_kind,id)=>{selected=id;},
  wireSplitter:wireVerticalSplitter,
  readWeights:n=>(weights.get(n)??Array(n).fill(1/n)).slice(),
  resizePair:(n,i,delta,initial)=>{const w=resizedPaneWeights(n,i,delta,900,initial);if(w)weights.set(n,w);},
  applyWidths:n=>byId('results-grid').style.setProperty('--lower-columns',paneColumns(n,weights.get(n)))
});
controller.bind(()=>count);
assert.equal(selected,'results');
assert.equal(byId('output-pane').hidden,false);
assert.equal(byId('definitions-pane').hidden,false);
assert.equal(byId('terminal-pane').hidden,false);
const splitters=()=>byId('results-grid').children.filter(e=>e.className==='vertical-splitter lower-splitter');
assert.equal(splitters().length,2);
splitters()[0].dispatch('keydown',{key:'ArrowRight',preventDefault(){}});
assert.ok(weights.get(3)[0]>1/3);
splitters()[1].dispatch('pointerdown',{clientX:100,pointerId:1});
splitters()[1].dispatch('pointermove',{clientX:125});
splitters()[1].dispatch('pointerup');
controller.close('info');
assert.equal(controller.names().length,3);
assert.equal(splitters().length,2);
controller.close('terminal');
assert.equal(splitters().length,1);
controller.close('html');
assert.equal(splitters().length,0);
controller.create('terminal',count);
assert.equal(splitters().length,1);
controller.select('results',1);
assert.equal(splitters().length,0);
console.log('Lower tabs, splitter drag, keyboard and closing passed');
