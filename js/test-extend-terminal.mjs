import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {translateNice,coreToExtend,formatNice} from '../studio/fjnice.mjs';
import {compileLanguage,convertLanguage,formatLanguage} from '../studio/languages.mjs';
import {Interpreter} from './fjson.mjs';
assert.deepEqual(
  translateNice('sum(r^2<1) .with. {x:=random(), y:=random(), r:=x^2+y^2}'),
  translateNice('let({x:=random(), y:=random(), r:=x^2+y^2}, sum(r^2<1))')
);
const cases=[
 ['let({inc := (x -> (x + 1))}, inc(41))',42],
 ['let({inc := (x -> (x + 1))}, @inc 41)',42],
 ['@let {inc := (x -> (x + 1))} @inc 41',42],
 ['@letrec {fac := (n -> if(n <= 1, 1, n * fac(n - 1)))} @fac 5',120],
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
assert.equal(compileLanguage('extend',convertLanguage('fjson','extend','["@plus",1,2]'))[0],'@plus');
assert.equal(new Interpreter().eval(compileLanguage('extend',convertLanguage('fjnice','extend','2+3'))),5);
assert.equal(new Interpreter().eval(compileLanguage('extend',formatLanguage('extend','@plus 2 3'))),5);

// Convert the shared FJ@nice corpus through the public FJSON → extend route.
const shared=JSON.parse(readFileSync(new URL('../tests/fjnice_shared.json',import.meta.url),'utf8'));
let converted=0;
for(const fixture of shared){
 let ast;
 try{ast=compileLanguage('fjnice',fixture.source,{operators:fixture.operators});}
 catch(error){if(fixture.parse_error)continue;throw error;}
 const json=JSON.stringify(ast);
 const extended=convertLanguage('fjson','extend',json);
 assert.deepEqual(compileLanguage('extend',extended),ast,fixture.source);
 assert.ok(!extended.startsWith('core('),'Unexpected whole-program fallback: '+fixture.source);
 converted++;
}
console.log(converted+' shared conversion cases passed');
