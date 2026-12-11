import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translateNice,coreToNice,formatNice,formatFjson} from '../studio/fjnice.mjs';
import {parseJson} from '../js/fjson.mjs';
const cases=JSON.parse(readFileSync(new URL('./examples/portable.json',import.meta.url),'utf8')).filter(c=>c.chapter>=145&&c.chapter<=160);
const normalize=x=>JSON.parse(JSON.stringify(x));
for(const c of cases){
  const ast=normalize(translateNice(c.nice));
  assert.deepEqual(ast,c.ast,c.id);
  assert.deepEqual(normalize(translateNice(coreToNice(ast))),ast,c.id+' roundtrip');
  assert.deepEqual(normalize(translateNice(formatNice(c.nice))),ast,c.id+' nice formatter');
  assert.deepEqual(normalize(parseJson(formatFjson(JSON.stringify(ast)))),ast,c.id+' JSON formatter');
  // Deep equality alone does not check declaration key order.
  for(const transformed of [translateNice(coreToNice(ast)),translateNice(formatNice(c.nice)),parseJson(formatFjson(JSON.stringify(ast)))])
    assert.equal(JSON.stringify(transformed),JSON.stringify(ast),c.id+' order');
}
console.log(cases.length+' Internals fixtures checked for AST roundtrip and formatting');
