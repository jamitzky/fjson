import assert from 'node:assert/strict';
import {
  definitionEntries, definitionPreview, createDefinitionsController
} from '../studio/definitions-controller.mjs';

class Closure { constructor(names){this.names=names;} }
class LogicVar { constructor(name){this.name=name;} }
class Goal {}
const types={Closure,LogicVar,Goal};
const builtins=new Map([['@plus',()=>1],['@unchanged',null]]);
const user=new Map([['z',42],['@plus',()=>2],['a',new Closure(['x','y'])],['@unchanged',null]]);
assert.deepEqual(definitionEntries(user,builtins).map(([name])=>name),['@plus','a','z']);
assert.equal(definitionPreview(new Closure(['x','y']),types),'(x, y) → …');
assert.equal(definitionPreview(new LogicVar('v'),types),'!v');
assert.equal(definitionPreview(new Goal(),types),'Goal');
assert.equal(definitionPreview([1,2],types),'Array [2]');
assert.equal(definitionPreview({x:1},types),'Objekt');
assert.equal(definitionPreview('x'.repeat(170),types).length,160);
function el(tag) {
 return {tag, dataset:{}, children:[], className:'', textContent:'',
   replaceChildren(...nodes){this.children=[...nodes];},
   append(...nodes){this.children.push(...nodes);}
 };
}
const list=el('section'),count=el('span');
const controller=createDefinitionsController({list,count,createElement:el,types});
assert(Object.isFrozen(controller));
controller.render(builtins,builtins);
assert.equal(count.textContent,'0');
assert.equal(list.children.length,1);
assert.equal(list.children[0].textContent,'Noch keine globalen Definitionen.');
controller.render(user,builtins);
assert.equal(count.textContent,'3');
assert.deepEqual(list.children.map(row=>row.dataset.name),['@plus','a','z']);
assert.equal(list.children[1].children[1].textContent,'(x, y) → …');
assert.equal(list.children[2].children[1].textContent,'42');
const hostile='<img src=x onerror=alert(1)>';
controller.render(new Map([['evil',hostile]]),new Map());
assert.equal(list.children[0].children[1].textContent,hostile,'untrusted preview must be plain text');
assert.equal(list.children[0].children[0].tag,'code');
console.log('S3b Definitions: filtering, sorting, previews, empty and text-only rendering passed');
