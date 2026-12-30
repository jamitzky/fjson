import assert from 'node:assert/strict';
import {translateNice,coreToExtend,formatNice} from '../studio/fjnice.mjs';
import {compileLanguage,convertLanguage} from '../studio/languages.mjs';
import {Interpreter} from './fjson.mjs';
const cases=[
 ['@plus 1 2',3],
 ['@times (@plus 1 2) 3',9],
 ['@plus 1 2 | @times 4',12],
 ['5 | @minus 2 _',-3],
 ['3 | @times _ _',9],
 ['[@plus 1 2, @times 3 4]',[3,12]],
 ['@let {inc: (@function [x] (@plus x 1))} (@inc 41)',42],
 ['@range 4 | @map (x -> x*x) _ | @reduce plus _ 0',14]
];
for(const [source,expected] of cases){
 const ast=compileLanguage('extend',source);
 assert.deepEqual(new Interpreter().eval(ast),expected,source);
 assert.equal(JSON.stringify(translateNice(coreToExtend(ast))),JSON.stringify(ast),source);
 assert.equal(JSON.stringify(translateNice(formatNice(source))),JSON.stringify(ast),source);
}
assert.deepEqual(compileLanguage('fjson',convertLanguage('extend','fjson','@plus 1 2')),['@plus',1,2]);
console.log(cases.length+' extend cases passed');
