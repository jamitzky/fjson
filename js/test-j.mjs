import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Interpreter } from './fjson.mjs';
import { ModuleLoader } from './modules.mjs';
import { jModuleSource } from '../web/j-library.mjs';
import { translateNice } from '../studio/fjnice.mjs';

const source = readFileSync(new URL('../modules/j.fjsonl', import.meta.url), 'utf8');
const cases = JSON.parse(readFileSync(new URL('../modules/j_cases.json', import.meta.url), 'utf8'));

test('offline IDE embeds the exact J module source', () => {
  assert.equal(jModuleSource.replace(/\r\n/g, '\n'), source.replace(/\r\n/g, '\n'));
});

test('J module uses only existing fjson runtime forms', () => {
  const fj = new Interpreter();
  new ModuleLoader(fj, { j: source }).load('["@import","j"]');
  for (const item of cases)
    assert.deepEqual(fj.eval(item.program), item.expected, item.name);
  assert.throws(() => fj.eval(['@let', { '@f': ['@insert@j', '@plus'] }, ['@f', []]]));
  assert.throws(() => fj.eval(['@curry@j', '@minus', 'middle', 10]));
});

test('FJ@nice constructors and indexed methods compose with J', () => {
  const vm=new Interpreter();
  new ModuleLoader(vm,{j:source}).load('["@import","j"]');
  const cases=[
    ['do Matrix := (xs) => {transpose := () -> transpose@j(xs)}, m := Matrix([[1,2],[3,4]]), @m["transpose"] end',[[1,3],[2,4]]],
    ['do Calc := () => {combine := fork@j(x -> x^2,times,x -> -x)}, c := Calc(), @c["combine"] 5 end',-125],
    ['do Vector := (xs) => {squares := () -> map(x -> x^2,xs)}, v := Vector([1,2,3]), @v["squares"] end',[1,4,9]],
    ['do Box := (data) => {answer := get(data,"answer")}, b := Box({"answer":42}), b["answer"] end',42],
    ['do Relation := (n) => {goal := x -> x === n}, r := Relation(7), Query(5,!X,apply(r["goal"],[!X])) end',[7]]
  ];
  for(const [program,expected] of cases)
    assert.deepEqual(vm.eval(translateNice(program)),expected,program);
});

test('computed pipe targets apply derived J functions', () => {
  const fj = new Interpreter();
  new ModuleLoader(fj, {j: source}).load('["@import","j"]');
  for (const [source, expected] of [
    ['range(10) | (insert@j(plus))', 45],
    ['range(10) | (@insert@j plus)', 45],
    ['[10,3,2] | (@insert@j minus)', 5],
    ['[1,2,3] | (@each@j (x -> x*x))', [1,4,9]],
  ]) assert.deepEqual(fj.eval(translateNice(source)), expected);
});

test('qualified J functions load on first use in a fresh session', () => {
  const fj = new Interpreter();
  const loader = new ModuleLoader(fj, {j: source});
  const ast = translateNice('range(10) | (@insert@j plus)');
  loader.loadReferenced(ast);
  assert.equal(fj.eval(ast), 45);
  loader.loadReferenced(ast);
  assert.equal(fj.eval(ast), 45);
});
