import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { translateNice, formatNice, coreToNice } from '../studio/fjnice.mjs';
import { Interpreter } from './fjson.mjs';
import { ModuleLoader } from './modules.mjs';

const jSource=readFileSync(new URL('../modules/j.fjsonl',import.meta.url),'utf8');
const evaluate=source=>{
 const vm=new Interpreter({maxSteps:200000,maxDepth:100});
 new ModuleLoader(vm,{j:jSource}).load('["@import","j"]');
 return vm.eval(translateNice(source));
};
const examples=[
 ['local Unicode scalar infix','let({⊕:=(a,b)->a+b},3⊕4)',7],
 ['J outer product with Unicode infix','let({⊗:=(a,b)->outer@j(times,a,b)},[1,2,3]⊗[4,5])',[[4,5],[8,10],[12,15]]],
 ['J matrix contraction with Unicode infix','let({⊛:=(a,b)->matmul@j(a,b)},[[1,2],[3,4]]⊛[[5,6],[7,8]])',[[19,22],[43,50]]],
 ['J function composition with Unicode infix','let({∘:=(f,g)->atop@j(f,g),inc:=x->x+1,sq:=x->x*x,h:=sq∘inc},h(3))',16],
 ['explicit J rank-0 reference semantics','rankApply@j(x->x*x,0,[[1,2],[3,4]])',[[1,4],[9,16]]],
];
test('FJSON/J spec Unicode examples execute on unchanged FJSON core',()=>{
 for(const [name,source,expected] of examples){
  const ast=translateNice(source),formatted=formatNice(source);
  assert.deepEqual(evaluate(source),expected,name);
  assert.deepEqual(translateNice(formatted),ast,name+' formatting');
  assert.deepEqual(translateNice(coreToNice(ast)),ast,name+' AST round trip');
 }
});
test('Unicode operator bindings stay lexical and nonreserved',()=>{
 assert.deepEqual(evaluate('let({⊗:=(x,y)->x-y},[10⊗3,let({⊗:=(x,y)->x+y},10⊗3),10⊗3])'),[7,13,7]);
 assert.deepEqual(translateNice('1+2⊗3',{ '⊗':['times',20] }),['@plus',1,['@times',2,3]]);
 assert.deepEqual(translateNice('1+2⊗3',{ '⊗':['times',6] }),['@times',['@plus',1,2],3]);
});
test('J modifier and verb signatures preserve higher-order semantics',()=>{
 assert.deepEqual(evaluate('let({f:=each@j(x->x*x)},f([1,2,3]))'),[1,4,9]);
 assert.deepEqual(evaluate('let({f:=fork@j(x->x*x,plus,x->2*x)},f(5))'),35);
});
