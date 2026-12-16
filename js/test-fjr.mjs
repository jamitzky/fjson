import assert from 'node:assert/strict';
import { Interpreter, parseJson } from './fjson.mjs';
import { translateR, FJRSyntaxError } from '../studio/fjr.mjs';
import { readFileSync } from 'node:fs';
const shared = JSON.parse(readFileSync(new URL('../tests/fjr_r01.json',import.meta.url), 'utf8'));
for (const c of shared) {
  assert.deepEqual(translateR(c.source), c.ast, c.source);
  assert.deepEqual(new Interpreter().eval(c.ast),c.expected,c.source);
}
const successes = [
  ['1+2*3',7], ['(1+2)*3',9], ['2^3^2',512], ['-2^2',-4],
  ['(-2)^2',4], ['2^-2',0.25], ['2*5%%3',4], ['17 %% 5',2],
  ['-5 %% 3',1], ['(2+3) %% 4',1], ['sqrt(16)',4], ['abs(-3)',3],
  ['ceiling(2.2)',3], ['trunc(-2.8)',-2], ['floor(2.8)',2],
  ['TRUE && FALSE',false], ['TRUE || FALSE',true], ['!TRUE',false],
  ['!(1 < 2)',false], ['!1 < 2',false], // R precedence: !(1 < 2).
  ['1 < 2 && 2 < 3',true], ['2==2.0',true], ['"@x"','@x'],
  ["'!X'",'!X']
];
successes.push(["'a\\nb'",'a\nb'], ['"\\u03c0"','π'], ['.5+1.5',2],
  ['1e2 + 5',105], ['TRUE == FALSE',false], ['NULL',null],
  ['# comment\r\n1 +\r\n 2 # continuation',3], ['(1 +\n 2)',3],
  ['1 +\n 2',3], ['2 * -3',-6]);
for (const [source, expected] of successes) {
  const ast = translateR(source);
  assert.deepEqual(parseJson(JSON.stringify(ast)),ast,source);
  assert.deepEqual(new Interpreter().eval(ast),expected,source);
}
assert.deepEqual(translateR('1+2*3'), ['@plus',1,['@times',2,3]]);
assert.deepEqual(translateR('-2^2'), ['@negate',['@pow',2,2]]);
assert.deepEqual(translateR('2^3^2'), ['@pow',2,['@pow',3,2]]);
assert.deepEqual(translateR('2*5%%3'), ['@times',2,['@mod',5,3]]);
assert.deepEqual(translateR('!1 < 2'), ['@not',['@lt',1,2]]);
assert.deepEqual(translateR('TRUE && FALSE'), ['@and',true,false]);
assert.deepEqual(translateR('"@x"'), ['@quote','@x']);
for (const [source, code] of [
  ['','E_EMPTY'], [' \n # hi','E_EMPTY'], ['1+','E_SYNTAX'],
  ['1**2','E_SYNTAX'], ['1+*2','E_SYNTAX'], ['1e','E_SYNTAX'],
  ['1e+','E_SYNTAX'], ['1.0.2','E_SYNTAX'], ['"abc','E_SYNTAX'],
  ['"a\\q"','E_UNSUPPORTED'], ['"\\u00xx"','E_SYNTAX'],
  ['3 %foo% 2','E_UNSUPPORTED'], ['1 %in% 2','E_UNSUPPORTED'],
  ['5 %/% 2','E_UNSUPPORTED'], ['1 %','E_SYNTAX'],
  ['1:3','E_UNSUPPORTED'], ['1 |> sqrt(2)','E_UNSUPPORTED'],
  ['2 & 1','E_UNSUPPORTED'], ['TRUE | FALSE','E_UNSUPPORTED'],
  ['1 && 2','E_TYPE'], ['TRUE + 1','E_TYPE'], ['sqrt(TRUE)','E_TYPE'],
  ['1 %% 2.5','E_TYPE'], ['TRUE == 1','E_TYPE'],
  ['NULL == NULL','E_UNSUPPORTED'], ['x','E_UNSUPPORTED'],
  ['foo(1)','E_UNSUPPORTED'], ['sqrt()','E_ARITY'],
  ['sqrt(1,2)','E_ARITY'], ['x <- 1','E_UNSUPPORTED'],
  ['1;2','E_UNSUPPORTED'], ['1\n2','E_UNSUPPORTED'],
  ['2^3^4^5^6^7^8^9^10^11^12^13^14^15^16^17^18^19^20^21^22^23^24^25^26^27^28^29^30^31^32^33^34^35^36^37^38^39^40^41^42^43^44^45^46^47^48^49^50^51^52^53^54^55^56^57^58^59^60^61^62^63^64^65^66^67^68^69^70^71^72^73^74^75^76^77^78^79^80^81^82^83^84^85^86^87^88^89^90^91^92^93^94^95^96^97^98^99^100^101^102^103^104^105^106^107^108^109^110^111^112^113^114^115^116^117^118^119^120^121^122^123^124^125^126^127^128^129^130','E_LIMIT']
]) {
  assert.throws(() => translateR(source), error =>
    error instanceof FJRSyntaxError && error.code === code &&
    Number.isInteger(error.line) && Number.isInteger(error.column),source);
}
assert.throws(()=>translateR('1'.repeat(32769)),e=>e.code==='E_LIMIT');
assert.throws(()=>translateR('('.repeat(129)+'1'+')'.repeat(129)),e=>e.code==='E_LIMIT');
assert.throws(()=>translateR(Array.from({length:8200},()=> '1').join('+')),e=>e.code==='E_LIMIT');
assert.throws(()=>translateR(null),TypeError);
let error;
try { translateR('1 +\n* 2'); } catch (e) { error=e; }
assert.ok(error instanceof FJRSyntaxError);
assert.equal(error.code,'E_SYNTAX');
assert.equal(error.line,2);
assert.equal(error.column,1);
console.log(successes.length+' fjR R01 expressions checked with FJSON interpreter; syntax/limit cases passed');
