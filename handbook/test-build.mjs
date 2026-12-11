import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const html=readFileSync(resolve(process.argv[2]||'dist/handbook','index.html'),'utf8');
const index=JSON.parse(readFileSync(new URL('./contents.json',import.meta.url),'utf8'));
for(const c of index.parts.flatMap(p=>p.chapters)){
  assert.equal(html.split('id="chapter-'+c.number+'"').length,2);
  assert.ok(html.includes('href="#chapter-'+c.number+'"'));
}
for(const a of index.appendices){
  assert.equal(html.split('id="appendix-'+a.letter+'"').length,2);
  assert.ok(html.includes('href="#appendix-'+a.letter+'"'));
}
const registry=JSON.parse(readFileSync(new URL('../fjson/function_registry.json',import.meta.url),'utf8'));
for(const name of Object.keys(registry))assert.equal(html.split('id="fn-'+name.slice(1)+'"').length,2,name);
assert.doesNotMatch(html,/<(?:script|iframe|object|embed)\b/i);
assert.match(html,/Erste Ausgabe/);
console.log('Handbook HTML index and chapter anchors verified');
