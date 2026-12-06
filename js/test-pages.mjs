import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildStandalone } from '../web/build-standalone.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../studio/fjnice.mjs';
import { Interpreter } from './fjson.mjs';

import { niceExamples, studioDoku } from '../studio/help.mjs';
assert.equal(niceExamples.flatMap(g=>g.items).length,59);
assert.ok(studioDoku(['map']).desc);
assert.ok(studioDoku(['suche','liste']).includes('@map'));
assert.equal(formatNice('[]'),'[]');
assert.equal(formatNice('do end'),'do end');
assert.deepEqual(translateNice(formatNice('do x:=2,[x,[],3] end')),translateNice('do x:=2,[x,[],3] end'));
assert.deepEqual(JSON.parse(formatFjson('["@map",["@function",["@x"],["@times","@x","@x"]],["@range",5]]')), ['@map',['@function',['@x'],['@times','@x','@x']],['@range',5]]);
for (const group of niceExamples) for (const item of group.items) {
  const expr = translateNice(item.code);
  assert.deepEqual(translateNice(formatNice(item.code)),expr);
  const vm = new Interpreter();
  if (item.data) vm.run(JSON.stringify({'@data':['@quote',JSON.parse(item.data)]}));
  if (group.title === 'Doku') {
    if(item.name.includes('Tippfehler')) assert.throws(()=>studioDoku(expr.slice(1)));
    else studioDoku(expr.slice(1));
  } else if (['Unbekannter Name','Falsche Argumentzahl','Division durch null'].includes(item.name)) {
    assert.throws(()=>vm.run(JSON.stringify(expr)),item.name);
  } else vm.run(JSON.stringify(expr));
}
const niceRuntime = new Interpreter();
const evaluateNice = source => niceRuntime.run(JSON.stringify(translateNice(source)));
assert.deepEqual(evaluateNice('{"x": 1 .+. 1}'), {x:2});
assert.deepEqual(evaluateNice('{"x": {"y": 2 .*. 3}, "z": [true, null, 1 .+. 2]}'), {x:{y:6},z:[true,null,3]});
assert.deepEqual(evaluateNice('{"@id":"@x","pattern":"!X","ast":["@plus",1,2]}'), {"@id":"@x",pattern:"!X",ast:["@plus",1,2]});
assert.deepEqual(evaluateNice('["@", "@plus", "!X", {"@x":1}]'), ["@", "@plus", "!X", {"@x":1}]);
assert.deepEqual(evaluateNice('{"text":"@x","logic":"!X"}'), {text:"@x",logic:"!X"});
assert.deepEqual(evaluateNice('{"__proto__": {"x":1}, "constructor": 2}'), JSON.parse('{"__proto__":{"x":1},"constructor":2}'));
assert.equal(evaluateNice('{"x": 40 .+. 2}["x"]'),42);
assert.deepEqual(evaluateNice('run(1,!Name,matcho({"name":"Ada","age":36},{"name":!Name}))'),["Ada"]);
assert.throws(()=>translateNice('{"x":1,"x":2}'));
assert.throws(()=>translateNice('{"@x":1 .+. 1}'));
assert.throws(()=>translateNice('{"x":1,}'));
assert.throws(()=>translateNice('{x:1}'));
const objectSource='{"x":1 .+. 1,"nested":{"a":[1,2],"empty":{}}}';
assert.deepEqual(translateNice(formatNice(objectSource)),translateNice(objectSource));
const objectAst={x:["@plus",1,1], nested:{a:["@sqrt",144]}};
assert.deepEqual(translateNice(coreToNice(objectAst)),objectAst);
assert.match(coreToNice(objectAst),/"nested"/);
assert.doesNotMatch(coreToNice(objectAst),/core\(/);
assert.equal(evaluateNice('2 .+. 3 .*. 4'), 14);
assert.equal(evaluateNice('7 ./. 2'),3.5);
assert.equal(evaluateNice('1 .gt. 2 .and. false .eq. false'), false);
assert.deepEqual(evaluateNice('map(x -> x .*. x, range(5))'), [0,1,4,9,16]);
assert.equal(evaluateNice('do local := 2, local .+. 3 end'), 5);
assert.throws(() => evaluateNice('local'));
assert.equal(evaluateNice('do fac := n -> if(n .le. 1, 1, n .*. fac(n .-. 1)), fac(5) end'), 120);
assert.equal(evaluateNice('"@literal"'), '@literal');
assert.equal(evaluateNice('"!X"'), '!X');
assert.equal(evaluateNice('do end'), null);
assert.equal(evaluateNice('1e3'), 1000);
assert.equal(evaluateNice('range(5)|map(x -> x .*. x, _)|length'), 5);
assert.throws(() => translateNice('1 .+.'));
assert.throws(() => translateNice('core("{\\"a\\":1,\\"a\\":2}")'));
for (const value of [[], [1,2], ['@map',['@function',['@x'],['@times','@x','@x']],['@range',5]], ['@quote','@x'], ['@let',{'@x':2},'@x'], {'a':1}, ['@function',{'@n':1},'@n']]) {
  assert.deepEqual(JSON.parse(JSON.stringify(translateNice(coreToNice(value)))), value);
}


class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.value = '';
    this.textContent = '';
    this.innerHTML = '';
    this.className = '';
    this.disabled = false;
    this.dataset = {};
    this.children = [];
    this.listeners = new Map();
    this.attributes = new Map();
    this.files = [];
    this.scrollTop = 0;
    this.scrollLeft = 0;
    this.scrollHeight = 0;
    this.selectionStart = 0;
    this.style = {
      values: new Map(),
      setProperty(name, value) { this.values.set(name, value); },
    };
  }
  addEventListener(name, fn) { this.listeners.set(name, fn); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  click() { this.clicked = true; return this.listeners.get('click')?.(); }
  getBoundingClientRect() {
    return { height: this.tag === 'workarea' ? 600 : 230,
      width: this.tag === 'top-pane' ? 1000 : this.tag === 'lower-pane' ? 800 :
        this.tag === 'shell-pane' ? 380 : 500 };
  }
  setPointerCapture() {}
  releasePointerCapture() {}
}

function documentFor(ids) {
  const elements = new Map(ids.map(id => [id, new Element(
    id === '#workarea' ? 'workarea' :
      id === '#top-pane' ? 'top-pane' :
      id === '#lower-pane' ? 'lower-pane' :
        id === '#shell-pane' ? 'shell-pane' : 'div')]));
  elements.created = [];
  globalThis.document = {
    querySelector: selector => elements.get(selector),
    createElement: tag => {
      const element = new Element(tag);
      elements.created.push(element);
      return element;
    },
  };
  return elements;
}

const browser = documentFor(['#run', '#summary', '#results']);
globalThis.fetch = async url => ({
  ok: url === './conformance.json',
  text: async () => readFileSync(new URL('./conformance.json', import.meta.url), 'utf8'),
});
await import('./browser-test.mjs');
for (let attempt = 0; attempt < 20 && browser.get('#run').disabled; attempt++)
  await new Promise(resolve => setTimeout(resolve, 0));
const browserCount = JSON.parse(readFileSync(
  new URL('./conformance.json', import.meta.url), 'utf8')).length + 5;
assert.equal(browser.get('#summary').textContent,
  browserCount + ' von ' + browserCount + ' Tests bestanden');
assert.equal(browser.get('#results').children.length, browserCount);
assert.ok(browser.get('#results').children.every(item => item.className === 'pass'));
await browser.get('#run').click();
assert.equal(browser.get('#results').children.length, browserCount);

const ideIds = [
  '#tabs', '#output', '#output-count', '#status', '.statusbar', '#binding-info',
  '#line-count', '#editor-title', '#editor-hint', '#data-title', '#data-hint',
  '#code-menu', '#code-menu-button', '#code-menu-content',
  '#shell-menu', '#shell-menu-button', '#shell-menu-content',
  '#tutorial-menu', '#tutorial-menu-button', '#tutorial-menu-content',
  '#tutorial-panel', '#tutorial-title', '#tutorial-progress', '#tutorial-body',
  '#tutorial-close', '#tutorial-prev', '#tutorial-next', '#tutorial-run',
  '#file-input', '#data-source', '#data-highlight', '#data-pane',
  '#editor-pane', '#top-pane', '#editor-splitter',
  '#workarea', '#output-pane', '#splitter', '#source', '#highlight',
  '#lower-pane', '#shell-pane', '#column-splitter', '#shell-source',
  '#shell-highlight', '#run-shell',
  '#new-code', '#new-nice', '#convert-code', '#format-code', '#to-nice', '#to-fjson', '#docs-open', '#handbook-open', '#help-panel', '#help-body', '#help-search', '#help-close', '#shell-language', '#new-data', '#run', '#open', '#save', '#reset', '#clear-output',
];
const pageSource = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const styleSource = readFileSync(new URL('../web/style.css', import.meta.url), 'utf8');
assert.match(pageSource, /id="top-pane"[\s\S]*id="source"[\s\S]*id="editor-splitter"[\s\S]*id="data-source"/);
assert.match(styleSource, /\.top-pane\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:/);
assert.match(pageSource, /id="code-menu-content"/);
assert.match(pageSource, /id="shell-menu-content"/);
assert.match(pageSource, /id="tutorial-menu-content"/);
assert.match(pageSource, /id="tutorial-panel"/);

async function checkIde(elements) {
  const get = id => elements.get('#' + id);
  const tabs = get('tabs');
  const editor = get('source');
  const dataEditor = get('data-source');
  const output = get('output');
  const result = () => output.children.at(-1).children[1].textContent;
  const currentEditor = () => tabs.children.find(slot =>
    slot.children[0].attributes.get('aria-selected') === 'true')?.dataset.kind === 'data'
    ? dataEditor : editor;
  const edit = text => {
    const source = currentEditor();
    source.value = text;
    source.listeners.get('input')();
  };
  const selectTab = index => tabs.children[index].children[0].click();
  const choose = (menu, id) => {
    get(menu + '-menu-button').click();
    const content = get(menu + '-menu-content');
    assert.equal(content.hidden, false);
    const button = content.children.flatMap(section => section.children)
      .find(child => child.dataset.example === id);
    assert.ok(button, id);
    button.click();
    assert.equal(content.hidden, true);
  };

  assert.ok(get('code-menu-content').children.length >= 7);
  assert.ok(get('shell-menu-content').children.length >= 3);
  assert.ok(get('tutorial-menu-content').children.length >= 7);

  choose('tutorial', 'tour_hello');
  assert.equal(get('tutorial-panel').hidden, false);
  assert.match(get('tutorial-body').innerHTML, /<strong>Willkommen!<\/strong>/);
  assert.match(get('tutorial-progress').textContent, /Schritt 1 von/);
  get('tutorial-next').click();
  assert.match(get('tutorial-title').textContent, /Datenarrays/);
  get('tutorial-prev').click();
  get('tutorial-run').click();
  assert.equal(get('tutorial-panel').hidden, true);
  assert.equal(result(), '"Hallo fjson!"');
  choose('tutorial', 'tour_modules');
  assert.match(get('tutorial-body').innerHTML, /@import/);
  get('tutorial-run').click();
  assert.equal(result(), '42');
  get('clear-output').click();

  assert.equal(tabs.children.length, 2);
  assert.equal(tabs.children[0].children[0].children[1].textContent, 'Input');
  assert.equal(tabs.children[1].children[0].children[1].textContent, 'Daten');
  assert.equal(get('shell-source').value, '["@plus", 1, 2]');
  assert.match(get('shell-highlight').innerHTML, /tok-name/);
  assert.match(editor.value, /@inc/);
  assert.match(get('highlight').innerHTML, /tok-name/);
  get('run').click();
  assert.equal(result(), '42');
  assert.equal(get('output-count').textContent, '1 Eintrag');

  get('new-data').click();
  assert.equal(tabs.children.length, 3);
  assert.equal(get('data-hint').textContent.includes('@data2'), true);
  edit('{"answer":7}');
  assert.match(get('data-highlight').innerHTML, /tok-key/);
  assert.match(editor.value, /@inc/);
  get('run').click();
  assert.equal(result(), '42');
  assert.match(tabs.children[2].children[0].children[2].textContent, /●/);

  selectTab(0);
  choose('code', 'get_data');
  get('run').click();
  assert.equal(result(), '42');
  edit('["@plus", ["@get", "@data2", "answer"], 1]');
  get('run').click();
  assert.equal(result(), '8');

  get('new-code').click();
  assert.equal(tabs.children.length, 4);
  edit('{"@n":9}');
  get('run').click();
  assert.equal(result(), '9');
  get('shell-source').value = '["@plus","@n",1]';
  get('shell-source').listeners.get('input')();
  get('run-shell').click();
  assert.equal(result(), '10');

  selectTab(2);
  get('file-input').files = [{ name: 'extra.json', text: async () => '{"answer":12}' }];
  await get('file-input').listeners.get('change')();
  assert.equal(dataEditor.value, '{"answer":12}');
  assert.equal(get('data-title').textContent, 'extra.json');
  get('shell-source').value = '["@get","@data2","answer"]';
  get('shell-source').listeners.get('keydown')({
    key: 'Enter', ctrlKey: true, preventDefault() {},
  });
  assert.equal(result(), '12');
  get('save').click();
  const download = elements.created.filter(node => node.tag === 'a').at(-1);
  assert.equal(download.download, 'extra.json');
  assert.equal(download.clicked, true);

  const splitter = get('splitter');
  splitter.listeners.get('pointerdown')({ clientY: 300, pointerId: 1 });
  splitter.listeners.get('pointermove')({ clientY: 250, pointerId: 1 });
  assert.equal(get('workarea').style.values.get('--output-height'), '280px');
  splitter.listeners.get('pointerup')({ pointerId: 1 });
  splitter.listeners.get('keydown')({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(get('workarea').style.values.get('--output-height'), '256px');
  assert.equal(splitter.attributes.get('aria-valuenow'), '256');

  const columnSplitter = get('column-splitter');
  columnSplitter.listeners.get('pointerdown')({ clientX: 300, pointerId: 2 });
  columnSplitter.listeners.get('pointermove')({ clientX: 350, pointerId: 2 });
  assert.equal(get('lower-pane').style.values.get('--shell-width'), '430px');
  columnSplitter.listeners.get('pointerup')({ pointerId: 2 });
  columnSplitter.listeners.get('keydown')({ key: 'ArrowLeft', preventDefault() {} });
  assert.equal(get('lower-pane').style.values.get('--shell-width'), '406px');
  assert.equal(columnSplitter.attributes.get('aria-valuenow'), '406');

  const editorSplitter = get('editor-splitter');
  editorSplitter.listeners.get('pointerdown')({ clientX: 300, pointerId: 3 });
  editorSplitter.listeners.get('pointermove')({ clientX: 350, pointerId: 3 });
  assert.equal(get('top-pane').style.values.get('--code-width'), '550px');
  editorSplitter.listeners.get('pointerup')({ pointerId: 3 });
  editorSplitter.listeners.get('keydown')({ key: 'ArrowLeft', preventDefault() {} });
  assert.equal(get('top-pane').style.values.get('--code-width'), '526px');

  tabs.children[2].children[1].click();
  assert.equal(tabs.children.length, 3);
  selectTab(0);
  edit('["@get","@data2","answer"]');
  get('run').click();
  assert.match(result(), /ResolutionError/);

  get('clear-output').click();
  assert.equal(get('output-count').textContent, '0 Einträge');
  get('reset').click();
  get('shell-source').value = '"@n"';
  get('run-shell').click();
  assert.match(result(), /ResolutionError/);

  selectTab(1);
  edit('[1,]');
  selectTab(0);
  edit('["@plus",1,2]');
  get('run').click();
  assert.match(result(), /SyntaxError/);
  assert.match(get('status').textContent, /Daten/);

  const fred = JSON.parse(readFileSync(new URL('../examples/fred.json', import.meta.url), 'utf8'));
  choose('code', 'logic_match');
  get('run').click();
  assert.deepEqual(JSON.parse(result()), ['Fred']);
  assert.deepEqual(JSON.parse(dataEditor.value), fred);
  assert.match(dataEditor.value, /\{"type":"office","number":"01962 001234"\}/);
  assert.match(editor.value, /"@kommentar": "Hinweis:/);
  assert.match(editor.value, /\["@run",/);
  assert.doesNotMatch(editor.value, /\[\s*\n\s*"@run"/);
  choose('code', 'graph_refs');
  get('run').click();
  assert.deepEqual(JSON.parse(result()), ['Winchester']);
  assert.equal(JSON.parse(dataEditor.value).companies[0].name, 'ACME');
  choose('code', 'map_squares');
  get('run').click();
  assert.deepEqual(JSON.parse(result()), [1, 4, 9, 16, 25]);
  choose('code', 'list_ast');
  get('run').click();
  assert.deepEqual(JSON.parse(result()), ['@plus', 41, 1]);
  choose('code', 'j_fork');
  get('run').click();
  assert.equal(result(), '35');
  get('reset').click();
  get('run').click();
  assert.equal(result(), '35');
  choose('tutorial', 'tour_j_mean');
  assert.match(get('tutorial-body').innerHTML, /Mittelwert/);
  get('tutorial-run').click();
  assert.equal(result(), '4');
  choose('shell', 'Quadratwurzel');
  assert.equal(get('shell-source').value, '["@sqrt",144]');
  get('run-shell').click();
  assert.equal(result(), '12');
  selectTab(1);
  assert.equal(JSON.parse(dataEditor.value).companies[0].name, 'ACME');
  assert.equal(get('data-hint').textContent.includes('@data'), true);

  get('new-nice').click();
  edit('sq := x -> x .*. x');
  get('run').click();
  get('shell-language').value = 'nice';
  get('shell-language').listeners.get('change')();
  get('shell-source').value = 'sq(7)';
  get('run-shell').click();
  assert.equal(result(), '49');
  edit('map(sq, range(5))');
  get('convert-code').click();
  assert.deepEqual(JSON.parse(editor.value), ['@map','@sq',['@range',5]]);
  get('run').click();
  assert.deepEqual(JSON.parse(result()), [0,1,4,9,16]);
  get('convert-code').click();
  get('run').click();
  assert.deepEqual(JSON.parse(result()), [0,1,4,9,16]);
  get('shell-language').value = 'json';
  get('shell-source').value = '["@sq",8]';
  get('run-shell').click();
  assert.equal(result(), '64');
  get('format-code').click();
  get('run').click();
  assert.deepEqual(JSON.parse(result()),[0,1,4,9,16]);
  get('docs-open').click();
  assert.match(get('help-body').innerHTML, /@map/);
  get('help-search').value='Unifikation';
  get('help-search').listeners.get('input')();
  assert.match(get('help-body').innerHTML, /@unify/);
  get('handbook-open').click();
  assert.match(get('help-body').innerHTML, /Was ist fjnice/);
  choose('code','nice_Grundlagen_1');
  get('run').click(); assert.equal(result(),'3');
  get('shell-language').value='nice'; get('shell-source').value='doku("map")';
  get('run-shell').click(); assert.equal(JSON.parse(result()).name,'@map');
}

const modular = documentFor(ideIds);
await import('../web/app.mjs');
await checkIde(modular);
console.log('Browser-Testseite: ' + browserCount + '/' + browserCount +
  '; IDE: Tabs, Daten, Ausgabe, Dateien und Splitter geprüft');

const standalone = readFileSync(new URL('../web/fjson-studio.html', import.meta.url), 'utf8');
assert.equal(standalone, buildStandalone(), 'Standalone-Datei muss dem Build entsprechen');
assert.doesNotMatch(standalone, /<(?:script|link)\b[^>]*(?:src|href)=/i);
const scripts = [...standalone.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1);
const offline = documentFor(ideIds);
runInNewContext(scripts[0][1], {
  document: globalThis.document, URL, Blob, setTimeout,
});
await checkIde(offline);
console.log('Offline-IDE: Einzeldatei, Build-Gleichheit und dieselben Funktionen geprüft');
