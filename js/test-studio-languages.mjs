import assert from 'node:assert/strict';
import { Interpreter } from './fjson.mjs';
import {
  languages, listLanguages, compileLanguage, formatLanguage,
  convertLanguage, getLanguageDiagnostics
} from '../studio/languages.mjs';

const ids = languages.list().map(x => x.id);
assert.deepEqual(ids, ['fjson', 'fjnice', 'fjscript']);
assert.deepEqual(listLanguages().map(x => x.id), ids);
assert.equal(languages.list()[0].formats, true);
assert.equal(languages.list()[2].formats, false);
languages.list()[0].label = 'corrupted';
assert.equal(languages.list()[0].label, 'FJSON');

const source = [
  ['fjson', '["@plus",20,22]'],
  ['fjnice', '20 + 22'],
  ['fjscript', 'let x = 20; x = x + 22; x;']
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

console.log('S2 language facade: three frontends, aliases, formats, conversions and diagnostics passed');
