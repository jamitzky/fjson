import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter, parseJson } from './fjson.mjs';
import { translateR, FJRSyntaxError } from '../studio/fjr.mjs';
const cases=JSON.parse(readFileSync(new URL('../tests/fjr_r02a.json',import.meta.url),'utf8'));
const shared=JSON.parse(readFileSync(new URL('../tests/fjr_r02a_ast.json',import.meta.url),'utf8'));
for(const c of cases) {
  const ast=translateR(c.source);
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson(JSON.stringify(ast)))),ast,c.source);
  assert.deepEqual(new Interpreter({maxSteps:200000}).eval(ast),c.expected,c.source);
}
for (const c of shared) {
  assert.deepEqual(JSON.parse(JSON.stringify(translateR(c.source))),c.ast,c.source);
  assert.deepEqual(new Interpreter({maxSteps:200000}).eval(c.ast),c.expected,c.source);
}
const errors=[
  ['y + 1','E_UNSUPPORTED'], ['x <- x+1','E_UNSUPPORTED'],
  ['f <- function(x) x; f()','E_ARITY'],
  ['f <- function(x) x; f(1,2)','E_ARITY'],
  ['f <- function(x,x) x; f(1,2)','E_SYNTAX'],
  ['f <- function(x=2) x; f()','E_UNSUPPORTED'],
  ['f <- function(x) {return(1); 2}; f(2)','E_UNSUPPORTED'],
  ['return(3)','E_UNSUPPORTED'],
  ['if(1) 2 else 3','E_TYPE'],
  ['if(TRUE) 2','E_UNSUPPORTED'],
  ['f <- function(x) x; f(x=1)','E_UNSUPPORTED'],
  ['f <- function(x) x; f(2,)','E_SYNTAX'],
  ['f <- 2; f(3)','E_TYPE'],
  ['<BT>%in%<BT> <- function(a,b) a; 3','E_UNSUPPORTED'],
  ['3 %foo% 2','E_UNSUPPORTED'],
  ['<BT>%foo%<BT> <- function(a) a; 3 %foo% 2','E_ARITY'],
  ['<BT>x<BT> <- 3; x','E_UNSUPPORTED'],
  ['x <- 2; for (i in 1:3) x','E_UNSUPPORTED'],
  ['x <- 2; while(TRUE) x','E_UNSUPPORTED'],
  ['x <- 2; x <<- 3','E_SYNTAX']
];
for (const [raw,code] of errors) {
  const source=raw.replaceAll('<BT>',String.fromCharCode(96));
  assert.throws(()=>translateR(source),e=>e instanceof FJRSyntaxError&&e.code===code,
    source);
}
console.log(cases.length+' fjR R02a lexical/closure/infix cases, '+errors.length+' rejection cases passed');
