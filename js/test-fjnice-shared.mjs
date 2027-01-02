import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter, FjsonError, ResourceLimitError } from './fjson.mjs';
import { translateNice, formatNice, coreToNice } from '../studio/fjnice.mjs';
import { lookupDoku } from './registry.mjs';
const cases=JSON.parse(readFileSync(new URL('../tests/fjnice_shared.json',import.meta.url),'utf8'));
const registry=JSON.parse(readFileSync(new URL('../fjson/function_registry.json',import.meta.url),'utf8'));
// Compare portable JSON values, not host-language object prototypes.
const portable = x => JSON.parse(JSON.stringify(x));
for(const c of cases) {
  if(c.parse_error){assert.throws(()=>translateNice(c.source,c.operators),undefined,c.source);continue;}
  const ast=translateNice(c.source,c.operators);
  if(Object.hasOwn(c,'ast')) assert.deepEqual(portable(ast),c.ast,c.source);
  assert.deepEqual(portable(translateNice(formatNice(c.source,88,c.operators),c.operators)),portable(ast),c.source);
  assert.deepEqual(portable(translateNice(coreToNice(ast))),portable(ast),c.source);
  const vm=new Interpreter();
  if(c.error) assert.throws(()=>vm.eval(ast),e=>e instanceof FjsonError&&e.name===c.error,c.source);
  else assert.deepEqual(portable(vm.eval(ast)),c.expected,c.source);
}
const vm=new Interpreter();
assert.deepEqual(vm.eval(['@doku']),Object.keys(registry).sort());
for(const [name,metadata] of Object.entries(registry)){
  assert.deepEqual(lookupDoku(name),metadata,name);
  assert.deepEqual(vm.eval(['@doku',['@quote',name]]),metadata,name);
  if(metadata.kind==='function') assert.deepEqual(vm.global.values.get(name).arity,metadata.arity,name);
}
assert.deepEqual([...vm.global.values.keys()].sort(),Object.keys(registry).filter(n=>registry[n].kind==='function').sort());
assert.ok(lookupDoku('suche','liste').includes('@map'));
const copy=lookupDoku('map');copy.name='corrupted';assert.equal(lookupDoku('map').name,'@map');
assert.throws(()=>new Interpreter({maxSteps:20}).eval(['@sum',...Array.from({length:30},(_,i)=>i)]),ResourceLimitError);
console.log(cases.length+' shared fjnice cases; registry metadata and resource limit checked');

assert.deepEqual(portable(translateNice('x+y ~ {x := 3, y := 4}')),
  portable(translateNice('x+y .with. {x := 3, y := 4}')));
assert.deepEqual(portable(translateNice('() => {f := x -> g(x), g := x -> x+1}')),
  portable(translateNice('() -> letrec({f := x -> g(x), g := x -> x+1}, {"f": f, "g": g})')));
