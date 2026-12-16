import assert from 'node:assert/strict';
import { readFileSync,writeFileSync } from 'node:fs';
import { Interpreter,parseJson } from './fjson.mjs';
import { translateR,FJRSyntaxError } from '../studio/fjr.mjs';
const cases=JSON.parse(readFileSync(new URL('../tests/fjr_r02b2.json',import.meta.url),'utf8'));
const shared=JSON.parse(readFileSync(new URL('../tests/fjr_r02b2_ast.json',import.meta.url),'utf8'));
for (const [i,c] of cases.entries()) {
  const ast=translateR(c.source);
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson(JSON.stringify(ast)))),shared[i].ast,c.source);
  assert.deepEqual(new Interpreter({maxSteps:200000}).eval(ast),c.expected,c.source);
}
for (const [source,code] of [
  ['break','E_UNSUPPORTED'], ['next','E_UNSUPPORTED'],
  ['for(i in 1.5:3){}','E_TYPE'], ['for(i in x){}','E_UNSUPPORTED'],
  ['for(i in 1:3) i','E_UNSUPPORTED'],
  ['x<-0; while(x<2){y<-1}; x','E_UNSUPPORTED'],
  ['if(TRUE){x<-1}; 2','E_UNSUPPORTED'],
  ['x<-0; while(x<2){x<-"a"}; x','E_TYPE'],
  ['f<-function(x){break}; f(1)','E_UNSUPPORTED'],
  ['x<-0; while(TRUE){f<-function(){break}}','E_UNSUPPORTED']
]) assert.throws(()=>translateR(source),e=>e instanceof FJRSyntaxError&&e.code===code,source);
console.log(cases.length+' fjR R02b2 control-flow cases passed');
