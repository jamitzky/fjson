import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interpreter} from '../js/fjson.mjs';
import {translateNice} from '../studio/fjnice.mjs';
import {handbookApps} from './handbook-apps.mjs';
const root=new URL('../',import.meta.url);
const parts=JSON.parse(readFileSync(new URL('handbook/contents.json',root),'utf8')).parts;
assert.equal(handbookApps.length,parts.length);
assert.ok(readFileSync(new URL('handbook/examples/apps/16.fjnice',root),'utf8').includes('"type":"plot"'));
assert.ok(readFileSync(new URL('handbook/examples/walk.fjnice',root),'utf8').includes('"id":"handbook-walk"'));
for(const [i,entry] of handbookApps.entries()){
  assert.equal(entry.part,i+1);
  assert.equal(entry.title,parts[i].title);
  const source=readFileSync(new URL(`handbook/examples/apps/${String(i+1).padStart(2,'0')}.fjnice`,root),'utf8');
  assert.equal(entry.source,source);
  const vm=new Interpreter({maxSteps:100000,maxDepth:100});
  const app=vm.eval(translateNice(source));
  assert.equal(app.id,entry.id);
  assert.deepEqual(app.permissions,[]);
  const view=vm.invoke(app.view,[app.initialState],0);
  assert.equal(view.type,'column');
  if([3,5,11,13,16].includes(i+1))assert.ok(view.children.some(child=>child.type==='plot'));
  const first=vm.invoke(app.update,[app.initialState,{action:i===15?'step':'next'}],0);
  const progressed=vm.invoke(app.view,[first],0);
  assert.equal(progressed.type,'column');
  assert.notDeepEqual(first,app.initialState);
  assert.deepEqual(vm.invoke(app.update,[first,{action:'reset'}],0),app.initialState);
  if(i!==15){
    const chosen=vm.invoke(app.update,[app.initialState,{action:'value',value:7}],0);
    assert.equal(chosen.n,7);
    assert.equal(vm.invoke(app.view,[chosen],0).type,'column');
  }
  if(i===11){
    const typed=vm.invoke(app.update,[app.initialState,{action:'query',value:'<b>safe</b>'}],0);
    const cells=vm.invoke(app.view,[typed],0).children.at(-1).rows;
    assert.equal(cells[0][1],'<b>safe</b>');
  }
}
console.log(`${handbookApps.length} handbook apps compiled, rendered, updated and reset`);
