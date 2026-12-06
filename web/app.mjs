import { Closure, Goal, Interpreter, LogicVar, parseJson } from '../js/fjson.mjs';
import { fredData, refsData, showcaseGroups, shellGroups, lessonSource } from './showcase.mjs';
import { tutorialGroups, tutorialSteps } from './tutorial.mjs';
import { ModuleLoader } from '../js/modules.mjs';
import { jModuleSource } from './j-library.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../studio/fjnice.mjs';
import { niceExamples, niceHandbook, niceDocs, studioDoku } from '../studio/help.mjs';

const byId = id => document.querySelector('#' + id);
const editor = byId('source');
const highlight = byId('highlight');
const editorPane = byId('editor-pane');
const tabStrip = byId('tabs');
const newMenu = byId('new-menu');
const newMenuButton = byId('new-menu-button');
const newMenuContent = byId('new-menu-content');
const output = byId('output');
const outputCount = byId('output-count');
const status = byId('status');
const statusbar = document.querySelector('.statusbar');
const bindingInfo = byId('binding-info');
const lineCount = byId('line-count');
const editorTitle = byId('editor-title');
const editorHint = byId('editor-hint');
const codeMenu = byId('code-menu');
const codeMenuButton = byId('code-menu-button');
const codeMenuContent = byId('code-menu-content');
const shellMenu = byId('shell-menu');
const shellMenuButton = byId('shell-menu-button');
const shellMenuContent = byId('shell-menu-content');
const tutorialMenu = byId('tutorial-menu');
const tutorialMenuButton = byId('tutorial-menu-button');
const tutorialMenuContent = byId('tutorial-menu-content');
const tutorialPanel = byId('tutorial-panel');
const tutorialTitle = byId('tutorial-title');
const tutorialProgress = byId('tutorial-progress');
const tutorialBody = byId('tutorial-body');
const fileInput = byId('file-input');
const workarea = byId('workarea');
const splitter = byId('splitter');

let interpreter = new Interpreter();
let moduleLoader = new ModuleLoader(interpreter, { j: jModuleSource });
let tabs = [];
let active = null;
let nextId = 1;
const tabCounts = new Map();
let dataCount = 0;
let outputEntries = 0;
let outputHeight = 230;
let drag = null;
let tutorialIndex = 0;

function escapeHtml(value) {
  return value.replace(/[&<>"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  })[char]);
}

function tutorialMarkup(markdown) {
  const inline = value => escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return markdown.trim().split(/\n\s*\n/)
    .map(paragraph => '<p>' + inline(paragraph.replace(/\s*\n\s*/g, ' ')) + '</p>')
    .join('');
}

const niceTokenPattern = /"(?:\\.|[^"\\])*"|\.[+*/-]\.|\.[A-Za-z_][\w@]*\.|:=|->|![A-Z]\w*|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b[A-Za-z_][\w@]*\b|[{}:\[\](),|]/g;
const tokenPattern = /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}\[\],:]/g;
function colorize(value, nice = false) {
  let result = '';
  let end = 0;
  for (const match of value.matchAll(nice ? niceTokenPattern : tokenPattern)) {
    result += escapeHtml(value.slice(end, match.index));
    const token = match[0];
    let kind = 'punct';
    if (token.startsWith('"')) {
      kind = /^\s*:/.test(value.slice(match.index + token.length)) ? 'key' :
        nice ? 'string' : token.startsWith('"@') ? 'name' : token.startsWith('"!') ? 'logic' : 'string';
    } else if (/^-?\d/.test(token)) kind = 'number';
    else if (/^(true|false|null|do|end)$/.test(token)) kind = 'literal';
    else if (nice && token.startsWith('!')) kind = 'logic';
    else if (nice && /^[A-Za-z_.]/.test(token)) kind = 'name';
    result += '<span class="tok-' + kind + '">' + escapeHtml(token) + '</span>';
    end = match.index + token.length;
  }
  return result + escapeHtml(value.slice(end)) + '\n';
}

function updateLineCount(source) {
  const lines = source.value.split(/\r\n|\n|\r/).length;
  const currentLine = source.value.slice(0, source.selectionStart ?? 0)
    .split(/\r\n|\n|\r/).length;
  lineCount.textContent = 'Zeile ' + currentLine + ' · ' + lines +
    (lines === 1 ? ' Zeile' : ' Zeilen');
}

function updateCode() {
  highlight.innerHTML = colorize(editor.value, active?.language === 'nice');
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
  updateLineCount(editor);
}

function formatExample(value, depth = 0) {
  const leaf = item => item === null || typeof item !== 'object';
  if (leaf(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (value.every(leaf)) return JSON.stringify(value);
    const prefix = value.findIndex(item => !leaf(item));
    const first = prefix < 0 ? value.length : prefix;
    const head = '[' + value.slice(0, first).map(JSON.stringify).join(', ');
    const lines = [head + (first ? ',' : '')];
    for (let i = first; i < value.length; i++)
      lines.push('  '.repeat(depth + 1) + formatExample(value[i], depth + 1) +
        (i + 1 < value.length ? ',' : ''));
    lines.push('  '.repeat(depth) + ']');
    return lines.join('\n');
  }
  const entries = Object.entries(value);
  if (entries.every(([, item]) => leaf(item))) return JSON.stringify(value);
  const lines = ['{'];
  entries.forEach(([key, item], i) => lines.push('  '.repeat(depth + 1) +
    JSON.stringify(key) + ': ' + formatExample(item, depth + 1) +
    (i + 1 < entries.length ? ',' : '')));
  lines.push('  '.repeat(depth) + '}');
  return lines.join('\n');
}

function setStatus(message, failed = false) {
  status.textContent = message;
  statusbar.className = failed ? 'statusbar error' : 'statusbar';
}

function dataBindings() {
  return tabs.filter(tab => tab.kind === 'data')
    .map(tab => tab.binding).join(', ') || 'Keine Daten-Tabs';
}

function renderTabs() {
  tabStrip.replaceChildren();
  for (const tab of tabs) {
    const slot = document.createElement('div');
    slot.className = tab === active ? 'tab-slot active' : 'tab-slot';
    slot.dataset.type = tabType(tab);
    slot.dataset.kind = tab.kind;
    const select = document.createElement('button');
    select.className = 'tab-select';
    select.type = 'button';
    select.setAttribute('role', 'tab');
    select.setAttribute('aria-selected', String(tab === active));
    select.setAttribute('aria-label', tab.label);
    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.textContent = tab.kind === 'data' ? '{}' : tab.kind === 'shell' ? '›_' : '◇';
    select.append(icon);
    const label = document.createElement('span');
    label.textContent = tab.label;
    select.append(label);
    if (tab.dirty) {
      const mark = document.createElement('span');
      mark.className = 'dirty-mark';
      mark.textContent = '●';
      select.append(mark);
    }
    select.addEventListener('click', () => activateTab(tab));
    slot.append(select);
    const close = document.createElement('button');
    close.className = 'tab-close';
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', tab.label + ' schließen');
    close.addEventListener('click', () => closeTab(tab));
    slot.append(close);
    tabStrip.append(slot);
  }
}

function tabType(tab) {
  return tab.kind === 'data' ? 'json-data' :
    (tab.language === 'nice' ? 'fjnice' : 'fjson') + (tab.kind === 'shell' ? '-shell' : '');
}

function activateTab(tab) {
  if (!tab) {
    active = null;
    editor.value = '';
    editor.disabled = true;
    editorTitle.textContent = 'Kein Tab';
    editorHint.textContent = 'New window öffnet einen Tab';
    byId('run').disabled = true;
    byId('format-code').disabled = true;
    byId('save').disabled = true;
    byId('open').disabled = true;
    byId('to-nice').disabled = true;
    byId('to-fjson').disabled = true;
  } else {
    active = tab;
    editor.disabled = false;
    editorTitle.textContent = tab.label;
    editorHint.textContent = tabType(tab) + (tab.binding ? ' · ' + tab.binding + ' · Run validiert und bindet JSON' : ' · Strg/⌘+Enter zum Ausführen');
    editor.value = tab.content;
    editor.scrollTop = tab.scrollTop ?? 0;
    editor.scrollLeft = tab.scrollLeft ?? 0;
    editor.selectionStart = tab.cursor ?? 0;
    editor.selectionEnd = tab.cursor ?? 0;
    byId('run').disabled = false;
    byId('format-code').disabled = false;
    byId('save').disabled = false;
    byId('open').disabled = false;
    byId('to-nice').disabled = tab.kind === 'data' || tab.language === 'nice';
    byId('to-fjson').disabled = tab.kind === 'data' || tab.language !== 'nice';
  }
  bindingInfo.textContent = dataBindings();
  renderTabs();
  updateCode();
}

function addTab(kind, initial = false, language = 'json') {
  const type = tabType({kind,language});
  const number = (tabCounts.get(type) ?? 0) + 1;
  tabCounts.set(type,number);
  const dataNumber = kind === 'data' ? ++dataCount : 0;
  const tab = {
    id: nextId++, kind, language: kind === 'data' ? 'json' : language,
    label: type + (number === 1 ? '' : ' ' + number),
    binding: kind === 'data' ? '@data' + (dataNumber === 1 ? '' : dataNumber) : null,
    content: kind === 'data' ? (dataNumber === 1 ? '{\n  "answer": 41,\n  "items": [1, 2, 3]\n}' : '{}') :
      kind === 'shell' ? (language === 'nice' ? '1 .+. 2' : '["@plus", 1, 2]') :
      language === 'nice' ? 'map(x -> x .*. x, range(5))' :
      initial ? formatExample(lessonSource(showcaseGroups[1].lessons[0])) : '["@plus", 1, 2]',
    filename: null, dirty: false, module: null,
  };
  tabs.push(tab);
  activateTab(tab);
  setStatus(tab.label + ' geöffnet');
  return tab;
}

function closeTab(tab) {
  const index = tabs.indexOf(tab);
  if (index < 0) return;
  tabs.splice(index, 1);
  if (tab.binding) interpreter.global.values.delete(tab.binding);
  if (tab === active) activateTab(tabs[Math.min(index, tabs.length - 1)] ?? null);
  else renderTabs();
  bindingInfo.textContent = dataBindings();
}

function displayValue(value, seen = new WeakSet()) {
  if (value instanceof LogicVar) return '⟨Logikvariable !' + value.name + '⟩';
  if (value instanceof Closure) return '⟨Funktion (' + value.names.join(', ') + ')⟩';
  if (value instanceof Goal) return '⟨' + value.constructor.name + '⟩';
  if (value && typeof value === 'object' && typeof value.fn === 'function')
    return '⟨Native ' + (value.name ?? 'Funktion') + '⟩';
  if (value && typeof value === 'object') {
    if (seen.has(value)) return '⟨zyklischer Wert⟩';
    seen.add(value);
    if (Array.isArray(value)) return value.map(item => displayValue(item, seen));
    return Object.fromEntries(Object.entries(value).map(
      ([key, item]) => [key, displayValue(item, seen)]));
  }
  return value;
}

function format(value) {
  return JSON.stringify(displayValue(value), null, 2) ?? 'undefined';
}

function bindDataTabs() {
  const values = tabs.filter(tab => tab.kind === 'data').map(tab => {
    try { return [tab.binding, parseJson(tab.content)]; }
    catch (error) {
      throw new SyntaxError(tab.label + ' (' + tab.binding + '): ' + error.message);
    }
  });
  for (const [name, value] of values)
    interpreter.eval({ [name]: ['@quote', value] });
  return values;
}

function appendOutput(tab, result, failed) {
  if (outputEntries === 0) output.replaceChildren();
  const entry = document.createElement('div');
  entry.className = failed ? 'output-entry error' : 'output-entry';
  const label = document.createElement('div');
  label.className = 'output-label';
  label.textContent = tab.label + (tab.binding ? ' · ' + tab.binding : '') +
    (failed ? ' · Fehler' : ' · Ergebnis');
  const value = document.createElement('pre');
  value.className = 'output-value';
  value.textContent = result;
  entry.append(label, value);
  output.append(entry);
  outputEntries++;
  outputCount.textContent = outputEntries + (outputEntries === 1 ? ' Eintrag' : ' Einträge');
  output.scrollTop = output.scrollHeight;
}

function evaluateStudio(source, language) {
  return language === 'nice' ? interpreter.run(JSON.stringify(translateNice(source))) : interpreter.run(source);
}
function runActive() {
  const tab = active;
  if (!tab) return;
  if (tab.kind !== 'data' && !tab.content.trim()) return;
  try {
    let result;
    if (tab.kind === 'data') {
      // A data tab is never evaluated as FJSON, even if it contains @ names.
      result = parseJson(tab.content);
      interpreter.eval({[tab.binding]: ['@quote', result]});
      setStatus(tab.binding + ' validiert und gebunden');
    } else {
      if (tab.module === 'j' && !moduleLoader.loaded.has('j'))
        moduleLoader.load('["@import","j"]');
      bindDataTabs();
      result = evaluateStudio(tab.content, tab.language);
      setStatus(tab.label + ' ausgeführt · ' + interpreter.steps + ' Schritte');
    }
    appendOutput(tab, format(result), false);
  } catch (error) {
    appendOutput(tab, error.name + ': ' + error.message, true);
    setStatus(error.name + ': ' + error.message, true);
  }
}

function saveActive() {
  if (!active) return;
  const filename = active.filename ??
    (active.kind === 'data' ? active.binding.slice(1) + '.json' :
      tabType(active) + '-' + active.id + (active.language === 'nice' ? '.fjn' : '.fjson.json'));
  const url = URL.createObjectURL(new Blob([active.content], { type: active.language === 'nice' ? 'text/plain' : 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  active.filename = filename;
  active.dirty = false;
  renderTabs();
  setStatus(filename + ' gespeichert');
}

async function openFile() {
  const file = fileInput.files?.[0], tab = active;
  if (!file || !tab) return;
  try {
    const text = await file.text();
    if (!tabs.includes(tab)) return;
    if (tab.language === 'nice') translateNice(text); else parseJson(text);
    tab.module = null;
    tab.content = text;
    tab.filename = file.name;
    tab.label = file.name;
    tab.dirty = false;
    activateTab(tab);
    setStatus(file.name + ' geladen');
  } catch (error) {
    setStatus(error.name + ': ' + error.message, true);
    appendOutput(tab, error.name + ': ' + error.message, true);
  } finally { fileInput.value = ''; }
}

function clearOutput() {
  output.replaceChildren();
  const empty = document.createElement('p');
  empty.className = 'empty-output';
  empty.textContent = 'Ausführen zeigt Ergebnisse und Fehler hier an.';
  output.append(empty);
  outputEntries = 0;
  outputCount.textContent = '0 Einträge';
}

function setOutputHeight(height) {
  const max = Math.max(100, workarea.getBoundingClientRect().height - 150);
  outputHeight = Math.max(100, Math.min(max, Math.round(height)));
  workarea.style.setProperty('--output-height', outputHeight + 'px');
  splitter.setAttribute('aria-valuemax', String(max));
  splitter.setAttribute('aria-valuenow', String(outputHeight));
}

splitter.addEventListener('pointerdown', event => {
  drag = {
    y: event.clientY,
    height: byId('output-pane').getBoundingClientRect().height || outputHeight,
  };
  splitter.className = 'splitter dragging';
  splitter.setPointerCapture?.(event.pointerId);
});
splitter.addEventListener('pointermove', event => {
  if (drag) setOutputHeight(drag.height + drag.y - event.clientY);
});
for (const name of ['pointerup', 'pointercancel']) {
  splitter.addEventListener(name, event => {
    drag = null;
    splitter.className = 'splitter';
    splitter.releasePointerCapture?.(event.pointerId);
  });
}
splitter.addEventListener('keydown', event => {
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    setOutputHeight(outputHeight + (event.key === 'ArrowUp' ? 24 : -24));
  }
});

function newTab(kind, language = 'json') {
  closeMenu(newMenuContent,newMenuButton);
  return addTab(kind,false,language);
}
byId('new-code').addEventListener('click', () => newTab('code'));
byId('new-nice').addEventListener('click', () => newTab('code','nice'));
byId('new-data').addEventListener('click', () => newTab('data'));
byId('new-shell').addEventListener('click', () => newTab('shell'));
byId('new-nice-shell').addEventListener('click', () => newTab('shell','nice'));
closeMenu(newMenuContent,newMenuButton);
newMenuButton.addEventListener('click', () => toggleMenu(newMenuContent,newMenuButton));
function convertCode(target) {
  try {
    const from = active;
    if (!from || from.kind === 'data') return;
    const nice = from.language === 'nice';
    if (target === from.language) { setStatus('Bitte zuerst einen Tab der anderen Sprache auswählen', true); return; }
    const converted = nice ? formatFjson(JSON.stringify(translateNice(from.content))) : coreToNice(parseJson(from.content));
    const tab = addTab(from.kind, false, nice ? 'json' : 'nice');
    tab.content = converted;
    tab.module = from.module;
    tab.dirty = true;
    activateTab(tab);
    setStatus('Übersetzung in neuem Tab geöffnet');
  } catch (error) { setStatus(error.name + ': ' + error.message, true); }
}
byId('convert-code').addEventListener('click', () => convertCode());
byId('to-nice').addEventListener('click', () => convertCode('nice'));
byId('to-fjson').addEventListener('click', () => convertCode('json'));
byId('format-code').addEventListener('click', () => {
  try {
    const tab = active;
    if (!tab) return;
    tab.content = tab.language === 'nice' ? formatNice(tab.content) : formatFjson(tab.content);
    tab.dirty = true; activateTab(tab); setStatus('Quelltext formatiert');
  } catch(error) { setStatus(error.name + ': ' + error.message, true); }
});
byId('run').addEventListener('click', runActive);
byId('open').addEventListener('click', () => fileInput.click());
byId('save').addEventListener('click', saveActive);
byId('clear-output').addEventListener('click', clearOutput);
fileInput.addEventListener('change', openFile);
byId('reset').addEventListener('click', () => {
  interpreter = new Interpreter();
  moduleLoader = new ModuleLoader(interpreter, { j: jModuleSource });
  clearOutput();
  setStatus('Neue Interpreter-Sitzung');
});
function closeMenu(content, button) {
  content.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function toggleMenu(content, button) {
  const opening = content.hidden;
  for (const [otherContent, otherButton] of [
    [newMenuContent, newMenuButton],
    [codeMenuContent, codeMenuButton],
    [shellMenuContent, shellMenuButton],
    [tutorialMenuContent, tutorialMenuButton],
  ]) {
    if (otherContent !== content) closeMenu(otherContent, otherButton);
  }
  content.hidden = !opening;
  button.setAttribute('aria-expanded', String(opening));
}

function showTutorial(item) {
  const index = tutorialSteps.findIndex(step => step.id === item.id);
  if (index < 0) return;
  tutorialIndex = index;
  const current = tutorialSteps[index];
  tutorialTitle.textContent = current.title;
  tutorialProgress.textContent = `Schritt ${index + 1} von ${tutorialSteps.length}`;
  tutorialBody.innerHTML = tutorialMarkup(current.markdown);
  byId('tutorial-prev').disabled = index === 0;
  byId('tutorial-next').disabled = index === tutorialSteps.length - 1;
  tutorialPanel.hidden = false;
  closeMenu(tutorialMenuContent, tutorialMenuButton);
}

function loadDemoData(preset) {
  if (!preset) return;
  const data = tabs.find(tab => tab.binding === '@data') ?? addTab('data');
  data.binding = '@data';
  data.label = preset === 'fred' ? 'Fred · Daten' : 'Referenzen · Daten';
  data.filename = preset === 'fred' ? 'fred.json' : 'graph_refs.json';
  data.content = formatExample(preset === 'fred' ? fredData : refsData);
  data.dirty = true;
  activateTab(data);
}

function loadLesson(item) {
  if (item.niceSource !== undefined) {
    const tab = active?.kind === 'code' && active.language === 'nice' ? active : addTab('code', false, 'nice');
    if (item.niceData) {
      const data = tabs.find(t => t.binding === '@data') ?? addTab('data');
      data.content = formatFjson(item.niceData); data.dirty = true; activateTab(data);
    }
    tab.content = item.niceSource; tab.module = null; tab.dirty = true;
    activateTab(tab); closeMenu(codeMenuContent, codeMenuButton);
    setStatus(item.title + ' geladen' + (item.niceData ? ' · @data ersetzt' : ''));
    return;
  }
  const code = active?.kind === 'code' ? active : tabs.find(tab=>tab.kind==='code') ?? addTab('code');
  loadDemoData(item.data);
  code.content = code.language === 'nice' ? coreToNice(lessonSource(item)) : formatExample(lessonSource(item));
  code.module = item.module ?? null;
  code.dirty = true;
  activateTab(code);
  closeMenu(codeMenuContent, codeMenuButton);
  setStatus(item.title + ' geladen' + (item.data ? ' · @data ersetzt' : ''));
}

function loadSnippet(item) {
  const shell = active?.kind === 'shell' ? active :
    tabs.find(tab => tab.kind === 'shell' && tab.language === (active?.language ?? 'json')) ??
    addTab('shell',false,active?.language ?? 'json');
  loadDemoData(item.data);
  shell.content = shell.language === 'nice' ? coreToNice(item.source) : formatExample(item.source);
  shell.dirty = true;
  activateTab(shell);
  closeMenu(shellMenuContent, shellMenuButton);
  setStatus(item.title + ' in die Shell eingefügt' + (item.data ? ' · @data ersetzt' : ''));
  editor.focus?.();
}

function fillMenu(content, groups, itemsKey, onChoose) {
  content.replaceChildren();
  content.hidden = true;
  for (const group of groups) {
    const section = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = group.title;
    section.append(heading);
    for (const item of group[itemsKey]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.title;
      button.title = item.note ?? item.title;
      button.dataset.example = item.id ?? item.title;
      button.addEventListener('click', () => onChoose(item));
      section.append(button);
    }
    content.append(section);
  }
}

const niceLessonGroups = niceExamples.map(group => ({title:'fjnice · '+group.title,
  lessons:group.items.map((item,i)=>({title:item.name,id:'nice_'+group.title+'_'+i,niceSource:item.code,niceData:item.data}))}));
fillMenu(codeMenuContent, [...showcaseGroups,...niceLessonGroups], 'lessons', loadLesson);
const helpPanel = byId('help-panel'), helpBody = byId('help-body'), helpSearch = byId('help-search');
function showHelp(handbook = false) {
  helpPanel.hidden = false;
  helpSearch.hidden = handbook;
  if (handbook) { helpBody.innerHTML = niceHandbook; return; }
  const q = helpSearch.value.trim().toLowerCase();
  helpBody.innerHTML = Object.entries(niceDocs).sort(([a],[b])=>a.localeCompare(b))
    .filter(([name,d])=>!q || (name+' '+Object.values(d).join(' ')).toLowerCase().includes(q))
    .map(([name,d])=>'<details><summary><code>'+escapeHtml(name)+'</code> '+escapeHtml(d.args)+'</summary><p>'+escapeHtml(d.desc)+'</p><p>Ergebnis: '+escapeHtml(d.returns)+'</p><pre>'+escapeHtml(d.beispiel)+'</pre></details>').join('')
    || '<p>Keine Treffer.</p>';
}
byId('docs-open').addEventListener('click',()=>showHelp(false));
byId('handbook-open').addEventListener('click',()=>showHelp(true));
byId('help-close').addEventListener('click',()=>{helpPanel.hidden=true;});
helpSearch.addEventListener('input',()=>showHelp(false));
fillMenu(shellMenuContent, shellGroups, 'snippets', loadSnippet);
fillMenu(tutorialMenuContent, tutorialGroups, 'steps', showTutorial);
codeMenuButton.addEventListener('click', () => toggleMenu(codeMenuContent, codeMenuButton));
shellMenuButton.addEventListener('click', () => toggleMenu(shellMenuContent, shellMenuButton));
tutorialMenuButton.addEventListener('click', () => toggleMenu(tutorialMenuContent, tutorialMenuButton));
byId('tutorial-close').addEventListener('click', () => { tutorialPanel.hidden = true; });
byId('tutorial-prev').addEventListener('click', () => showTutorial(tutorialSteps[tutorialIndex - 1]));
byId('tutorial-next').addEventListener('click', () => showTutorial(tutorialSteps[tutorialIndex + 1]));
byId('tutorial-run').addEventListener('click', () => {
  loadLesson(tutorialSteps[tutorialIndex].lesson);
  tutorialPanel.hidden = true;
  runActive();
});
document.addEventListener?.('click', event => {
  if (!newMenu.contains(event.target)) closeMenu(newMenuContent,newMenuButton);
  if (!codeMenu.contains(event.target)) closeMenu(codeMenuContent, codeMenuButton);
  if (!shellMenu.contains(event.target)) closeMenu(shellMenuContent, shellMenuButton);
  if (!tutorialMenu.contains(event.target)) closeMenu(tutorialMenuContent, tutorialMenuButton);
});
document.addEventListener?.('keydown', event => {
  if (event.key === 'Escape') {
    closeMenu(newMenuContent,newMenuButton);
    closeMenu(codeMenuContent, codeMenuButton);
    closeMenu(shellMenuContent, shellMenuButton);
    closeMenu(tutorialMenuContent, tutorialMenuButton);
    tutorialPanel.hidden = true;
  }
});
function rememberEditorPosition() {
  if (!active) return;
  active.scrollTop = editor.scrollTop;
  active.scrollLeft = editor.scrollLeft;
  active.cursor = editor.selectionStart ?? 0;
}
editor.addEventListener('input', () => {
  if (!active) return;
  active.content = editor.value;
  active.dirty = true;
  rememberEditorPosition();
  updateCode();
  renderTabs();
});
for (const event of ['scroll','click','keyup']) editor.addEventListener(event, () => {
  rememberEditorPosition(); updateCode();
});
editor.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault(); runActive();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault(); saveActive();
  }
});

addTab('code', true);
addTab('data', true);
addTab('shell', true);
activateTab(tabs[0]);
setStatus('Bereit');
