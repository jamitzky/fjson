import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter,parseJson } from './fjson.mjs';
import { translateR,FJRSyntaxError } from '../studio/fjr.mjs';
const cases=JSON.parse(readFileSync(new URL('../tests/fjr_r02b1.json',import.meta.url),'utf8'));
for(const c of cases){
  const ast=translateR(c.source);
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson(JSON.stringify(ast)))),ast,c.source);
  assert.deepEqual(new Interpreter({maxSteps:200000}).eval(ast),c.expected,c.source);
}
const reject=[
  ['while(1) {}','E_TYPE'],
  ['x <- 0; while(x<2) x<-x+1; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { y <- 1; x<-x+1 }; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { while(FALSE){}; x<-x+1 }; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { break }; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { next }; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { return(4) }; x','E_UNSUPPORTED'],
  ['x <- 0; while(x<2) { x <- x+1 ','E_SYNTAX']
];
for(const [source,code] of reject)assert.throws(()=>translateR(source),
  e=>e instanceof FJRSyntaxError&&e.code===code,source);
console.log(cases.length+' fjR R02b1 while-state tests and '+reject.length+' negative tests passed');
