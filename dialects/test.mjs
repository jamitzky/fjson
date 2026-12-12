import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interpreter} from '../js/fjson.mjs';
import {ModuleLoader} from '../js/modules.mjs';
import {translateNice} from '../studio/fjnice.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const {profiles}=JSON.parse(read('./profiles.json'));
const cases=JSON.parse(read('./examples.json'));
const {studioDialectProfiles,studioDialectSources,studioAlgebraRegistry}=await import('../web/dialect-library.mjs');
const {validateAlgebraRegistry}=await import('./algebra.mjs');
const algebra=JSON.parse(read('./algebra.json'));
assert.deepEqual(studioAlgebraRegistry,algebra);
validateAlgebraRegistry(algebra,profiles);
assert.throws(()=>validateAlgebraRegistry({...algebra,policy:'rewrite-safe'},profiles));
assert.equal(algebra.dialects.flow.operators['∥'].laws.includes('not automatically commutative'),true);
assert.deepEqual(studioDialectProfiles,profiles);
for(const [n,s] of Object.entries(studioDialectSources))assert.equal(s,read('../modules/'+n+'.fjsonl'));
for(const p of Object.values(profiles))for(const n of p.modules)assert.ok(Object.hasOwn(studioDialectSources,n));
for(const c of cases){
 const p=profiles[c.profile], ast=translateNice(c.nice,p.operators);
 assert.deepEqual(JSON.parse(JSON.stringify(ast)),c.ast,c.id);
 for(const program of [ast,c.ast]){
  const vm=new Interpreter(), sources=Object.fromEntries(p.modules.map(n=>[n,read('../modules/'+n+'.fjsonl')]));
  const loader=new ModuleLoader(vm,sources);
  for(const n of p.modules)loader.load(JSON.stringify(['@import',n]));
  assert.deepEqual(JSON.parse(JSON.stringify(vm.eval(program))),c.expected,c.id);
 }
}
console.log(cases.length+' dialect examples checked');
