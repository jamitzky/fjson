import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter, FjsonError } from '../js/fjson.mjs';
import { ModuleLoader } from '../js/modules.mjs';
import { translateNice } from '../studio/fjnice.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const cases=JSON.parse(read('./examples/portable.json'));
const index=JSON.parse(read('./contents.json'));
const chapters=new Map(index.parts.flatMap(p=>p.chapters).map(c=>[c.number,c]));
const portable=x=>JSON.parse(JSON.stringify(x));
const ids=new Set();
for(const c of cases){
  assert.ok(!ids.has(c.id),c.id);ids.add(c.id);
  const chapter=chapters.get(c.chapter);
  assert.ok(chapter?.examples?.includes(c.id),c.id);
  const md=read('./'+chapter.path);
  assert.ok(md.includes('### Beispiel '+c.id+'\n'),c.id);
  const section=md.split('### Beispiel '+c.id+'\n')[1].split('\n##')[0];
  const moduleBlocks=[...section.matchAll(/^```jsonl\n([\s\S]*?)\n```$/gm)].map(m=>m[1]);
  assert.deepEqual(moduleBlocks,Object.values(c.moduleSources??{}),c.id);
  if(c.chapter>=161 && c.chapter<=180) {
    for(const [name,source] of Object.entries(c.moduleSources??{})){
      assert.match(name,/^[a-z]+$/);
      assert.equal(read('../modules/'+name+'.fjsonl').trimEnd(),source,c.id);
    }
  }
  const blocks=[...section.matchAll(/^```(text|json)\n([\s\S]*?)\n```$/gm)];
  assert.equal(blocks.length,2,c.id);
  assert.equal(blocks[0][2],c.nice,c.id);
  assert.deepEqual(JSON.parse(blocks[1][2]),c.ast,c.id);
  assert.ok(section.includes(c.error?'Erwarteter Fehlertyp: `'+c.error+'`':'Erwartetes Ergebnis: `'+JSON.stringify(c.expected)+'`'),c.id);
  assert.deepEqual(portable(translateNice(c.nice)),c.ast,c.id);
  for(const ast of [c.ast,translateNice(c.nice)]){
    const vm=new Interpreter();
    if(c.modules?.length){
      const sources={j:read('../modules/j.fjsonl'),...c.moduleSources};
      const loader=new ModuleLoader(vm,sources);
      for(const name of c.modules)loader.load(JSON.stringify(['@import',name]));
    }
    if(c.error)assert.throws(()=>vm.eval(ast),e=>e instanceof FjsonError&&e.name===c.error,c.id);
    else assert.deepEqual(portable(vm.eval(ast)),c.expected,c.id);
  }
}
for(const chapter of chapters.values())for(const id of chapter.examples??[])assert.ok(ids.has(id),id);
console.log(cases.length+' portable Handbook examples checked in JavaScript');
