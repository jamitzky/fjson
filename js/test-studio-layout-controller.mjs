import assert from 'node:assert/strict';
import { wireVerticalSplitter, createUpperSplitterController } from '../studio/layout-controller.mjs';

function element() {
  const events=new Map(), attrs=new Map(), css=new Map();
  return {
    events, attrs, css, children:[], removed:false,
    style:{setProperty:(name,value)=>css.set(name,value)},
    addEventListener:(name,fn)=>events.set(name,fn),
    setAttribute:(name,value)=>attrs.set(name,value),
    append(child){this.children.push(child);},
    remove(){this.removed=true;},
    dispatch(name,fields={}){events.get(name)?.(fields);}
  };
}
const handle=element(), moves=[];
wireVerticalSplitter(handle,()=>[.4,.6],(dx,initial)=>moves.push([dx,initial]));
handle.dispatch('pointermove',{clientX:40});
assert.deepEqual(moves,[]);
handle.dispatch('pointerdown',{clientX:20,pointerId:1});
handle.dispatch('pointermove',{clientX:50});
assert.deepEqual(moves,[[30,[.4,.6]]]);
handle.dispatch('pointerup');
handle.dispatch('pointermove',{clientX:60});
assert.equal(moves.length,1);
let prevented=0;
handle.dispatch('keydown',{key:'ArrowLeft',preventDefault:()=>prevented++});
handle.dispatch('keydown',{key:'ArrowRight',preventDefault:()=>prevented++});
handle.dispatch('keydown',{key:'Enter',preventDefault:()=>prevented++});
assert.deepEqual(moves.slice(1).map(x=>x[0]),[-24,24]);
assert.equal(prevented,2);

const grid=element(), panes=[1,2,3].map(id=>({id,view:{pane:element()}}));
let applies=0;
const edits=[];
const controller=createUpperSplitterController({
  grid,createElement:()=>element(),readWeights:n=>Array.from({length:n},()=>1/n),
  resizePair:(i,delta,initial)=>edits.push([i,delta,initial]),applyWidths:()=>applies++
});
assert(Object.isFrozen(controller));
controller.refresh(panes.slice(0,3));
assert.equal(grid.children.length,2);
assert.equal(applies,1);
assert.deepEqual(panes.map(p=>p.view.pane.css.get('grid-column')),['1','3','5']);
assert.equal(grid.children[0].attrs.get('role'),'separator');
assert.equal(grid.children[0].attrs.get('aria-orientation'),'vertical');
assert.equal(grid.children[0].attrs.get('aria-label'),'Resize upper windows 1 / 2');
assert.equal(grid.children[0].tabIndex,0);
controller.refresh(panes.slice(0,3));
assert.equal(grid.children.length,2,'unchanged visibility does not recreate splitters');
assert.equal(applies,2);
grid.children[0].dispatch('keydown',{key:'ArrowRight',preventDefault(){}});
assert.deepEqual(edits,[[0,24,[1/3,1/3,1/3]]]);
controller.refresh([panes[1],panes[2]]);
assert.equal(grid.children.length,3);
assert(grid.children[0].removed && grid.children[1].removed);
assert.equal(applies,3);
console.log('S3b splitter controller: lifecycle, pointer/keyboard resize, ARIA and stable DOM passed');
