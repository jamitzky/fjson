import assert from 'node:assert/strict';
import { Interpreter } from './fjson.mjs';
import {
  languages, listLanguages, compileLanguage, formatLanguage,
  convertLanguage, getLanguageDiagnostics
} from '../studio/languages.mjs';

const ids = languages.list().map(x => x.id);
assert.deepEqual(ids, ['fjson', 'fjnice', 'fjscript', 'fjr', 'extend']);
assert.deepEqual(listLanguages().map(x => x.id), ids);
assert.equal(languages.list()[0].formats, true);
assert.equal(languages.list()[2].formats, false);
languages.list()[0].label = 'corrupted';
assert.equal(languages.list()[0].label, 'FJSON');

const source = [
  ['fjson', '["@plus",20,22]'],
  ['fjnice', '20 + 22'],
  ['fjscript', 'let x = 20; x = x + 22; x;'],
  ['fjr', '20 + 22']
];
for (const [language, code] of source) {
  const ast = compileLanguage(language, code);
  const vm = new Interpreter();
  assert.equal(vm.eval(ast), 42, language);
  assert.deepEqual(getLanguageDiagnostics(language, code), [], language);
  assert.equal(new Interpreter().eval(compileLanguage('fjson', JSON.stringify(ast))), 42);
}
assert.deepEqual(compileLanguage('json', '42'), 42);
assert.deepEqual(compileLanguage('nice', '20+22'), ['@plus', 20, 22]);
assert.deepEqual(compileLanguage('script', '1+2'), ['@plus', 1, 2]);
assert.deepEqual(compileLanguage('fjs', '1+2'), ['@plus', 1, 2]);
assert.deepEqual(compileLanguage('r','2+3*4'), ['@plus',2,['@times',3,4]]);
assert.equal(languages.list()[3].extension,'.fjr');
assert.equal(languages.list()[3].formats,false);

assert.deepEqual(compileLanguage('fjson', formatLanguage('fjson', '["@plus", 20,22]')), ['@plus',20,22]);
assert.deepEqual(compileLanguage('fjnice', formatLanguage('fjnice', '20+22')), ['@plus',20,22]);
const nice = convertLanguage('fjson', 'fjnice', '["@plus",20,22]');
assert.equal(new Interpreter().eval(compileLanguage('fjnice', nice)), 42);
const json = convertLanguage('fjnice', 'fjson', '20+22');
assert.deepEqual(compileLanguage('fjson', json), ['@plus',20,22]);

assert.equal(getLanguageDiagnostics('fjson', '[1,]')[0].severity, 'error');
assert.equal(getLanguageDiagnostics('fjscript', 'const x = 1; x = 2;')[0].severity, 'error');
assert.equal(getLanguageDiagnostics('unknown', '42')[0].name, 'RangeError');
assert.throws(() => compileLanguage('unknown', '42'), RangeError);
assert.throws(() => compileLanguage('fjson', null), TypeError);
assert.throws(() => formatLanguage('fjscript', '1+2'), /not supported/);
assert.throws(() => convertLanguage('fjson', 'fjscript', '42'), /not supported/);
assert.throws(() => convertLanguage('fjson', 'fjr', '42'), /not supported/);
assert.throws(() => formatLanguage('fjr','2+3'), /not supported/);
assert.equal(getLanguageDiagnostics('fjr','2+3').length,0);
assert.deepEqual(getLanguageDiagnostics('fjr','x <- 2'),[]);
assert.match(getLanguageDiagnostics('fjr','x <- unknown_name')[0].message,/E_UNSUPPORTED/);
assert.equal(new Interpreter().eval(compileLanguage('fjr','x <- 2; x+3')),5);
const rFjson = convertLanguage('fjr','fjson','2+3*4');
assert.equal(new Interpreter().eval(compileLanguage('fjson',rFjson)),14);
const rNice = convertLanguage('fjr','fjnice','2+3*4');
assert.equal(new Interpreter().eval(compileLanguage('fjnice',rNice)),14);

console.log('S2 language facade: four frontends, aliases, formats, conversions and diagnostics passed');

// Format menu must preserve class and method syntax, even with prefix calls.
for (const source of [
  'do Point := (x,y) => {x := x, y := y, norm := () -> sqrt(x^2+y^2)}, p := Point(3,4), [@p["norm"], p["norm"]()] end',
  'do Scale := (k) => {run := x -> k*x}, s := Scale(3), @s["run"] 2 end',
  'let({P := (x) => {value := x, f := y -> @plus x y}}, P(3)["f"](4))',
  '@sum [1,2,3]',
  '@plus (2+3) 4'
]) {
  const formatted = formatLanguage('fjnice', source, {width: 48});
  assert.deepEqual(compileLanguage('fjnice', formatted), compileLanguage('fjnice', source), source);
  assert.equal(formatLanguage('fjnice', formatted, {width: 48}), formatted, source);
  if (source.includes('=>')) {
    assert.match(formatted, /=>/);
    assert.doesNotMatch(formatted, /@function|core\(/);
  }
}
