import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter } from '../js/fjson.mjs';
import { translateNice } from '../studio/fjnice.mjs';
import { createDomAdapter } from '../web/dom.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const cases=JSON.parse(read('./examples/dom.json'));
const index=JSON.parse(read('./contents.json'));
const chapters=new Map(index.parts.flatMap(p=>p.chapters).map(c=>[c.number,c]));
const portable=x=>JSON.parse(JSON.stringify(x));
const ids=new Set();
for(const c of cases){
  assert.ok(!ids.has(c.id),c.id);ids.add(c.id);
  const chapter=chapters.get(c.chapter);
  assert.ok(chapter?.hostExamples?.includes(c.id),c.id);
  const md=read('./'+chapter.path);
  assert.ok(md.includes('### Studio-Beispiel '+c.id+'\n'),c.id);
  const section=md.split('### Studio-Beispiel '+c.id+'\n')[1].split('\n##')[0];
  const blocks=[...section.matchAll(/^```text\n([\s\S]*?)\n```$/gm)];
  assert.equal(blocks.length,1,c.id);
  assert.equal(blocks[0][1],c.nice,c.id);
  assert.ok(section.includes(c.errorContains?'Erwartete Fehlermeldung enthält: `'+c.errorContains+'`':'Erwartetes Ergebnis: `'+JSON.stringify(c.expected)+'`'),c.id);
  const vm=new Interpreter();
  const tab={id:'handbook',domTree:{tag:'div',attrs:{},children:[]}};
  const errors=[];
  const adapter=createDomAdapter({
    target:()=>tab,paint:()=>{},
    accepts:(fn,n)=>vm.accepts(fn,n),
    invoke:(_tab,fn,event)=>{vm.steps=0;return vm.invoke(fn,[event],0);},
    onError:e=>errors.push(e)
  });
  for(const [name,arity,,fn] of adapter.functions)vm.registerStudioNative('@'+name+'@dom',arity,fn);
  const ast=translateNice(c.nice);
  if(c.errorContains)assert.throws(()=>vm.eval(ast),e=>String(e.message).includes(c.errorContains),c.id);
  else assert.deepEqual(portable(vm.eval(ast)),c.expected,c.id);
  if(c.event){
    assert.ok(section.includes('Simuliertes Event: `'+JSON.stringify(c.event)+'`'),c.id);
    assert.ok(section.includes('Erwarteter Baum danach: `'+JSON.stringify(c.after)+'`'),c.id);
    adapter.dispatch(tab,c.event);
    assert.deepEqual(errors,[],c.id);
    assert.deepEqual(portable(tab.domTree),c.after,c.id);
  }
  adapter.clear();
}
for(const chapter of chapters.values())for(const id of chapter.hostExamples??[])assert.ok(ids.has(id),id);
console.log(cases.length+' Studio DOM Handbook examples checked with real adapter and simulated events');
