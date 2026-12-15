import assert from 'node:assert/strict';
import { createResultsController } from '../studio/results-controller.mjs';

function el(tag) {
  return {
    tag, className:'', textContent:'', children:[], scrollHeight:157, scrollTop:0,
    append(...nodes){this.children.push(...nodes);},
    replaceChildren(...nodes){this.children=[...nodes];}
  };
}
const output=el('section'), counter=el('span');
const controller=createResultsController({output,outputCount:counter,createElement:el});
assert(Object.isFrozen(controller));
controller.clear();
assert.equal(controller.count(),0);
assert.equal(output.children.length,1);
assert.equal(output.children[0].className,'empty-output');
assert.equal(counter.textContent,'0 Einträge');

controller.append({label:'Code'},'42',false);
assert.equal(controller.count(),1);
assert.equal(output.children.length,1,'first result replaces placeholder');
assert.equal(output.children[0].className,'output-entry');
assert.equal(output.children[0].children[0].textContent,'Code · Ergebnis');
assert.equal(output.children[0].children[1].tag,'pre');
assert.equal(output.children[0].children[1].textContent,'42');
assert.equal(counter.textContent,'1 Eintrag');
assert.equal(output.scrollTop,157);

const unsafe='<img src=x onerror=alert(1)>';
controller.append({label:'Data',binding:'@data'},unsafe,true);
assert.equal(controller.count(),2);
assert.equal(output.children[1].className,'output-entry error');
assert.equal(output.children[1].children[0].textContent,'Data · @data · Fehler');
assert.equal(output.children[1].children[1].textContent,unsafe,'untrusted data must stay text');
assert.equal(counter.textContent,'2 Einträge');
controller.clear();
assert.equal(output.children.length,1);
assert.equal(controller.count(),0);
controller.append({label:'Again'},'ok',false);
assert.equal(output.children.length,1);
assert.equal(output.children[0].children[1].textContent,'ok');
console.log('S3b Results output: append/error, text-only rendering, count, clear passed');
