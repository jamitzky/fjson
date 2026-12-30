import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildStandalone } from '../web/build-standalone.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../studio/fjnice.mjs';
import { Interpreter } from './fjson.mjs';

import { niceExamples, studioDoku } from '../studio/help.mjs';
assert.equal(niceExamples.flatMap(g=>g.items).length,72);
assert.ok(studioDoku(['map']).desc);
assert.ok(studioDoku(['suche','liste']).includes('@map'));
assert.equal(formatNice('[]'),'[]');
assert.equal(coreToNice(['@let',{'@x':2},'@x']),'let({x := 2}, x)');
assert.equal(coreToNice(['@letrec',{},42]),'letrec({}, 42)');
assert.equal(formatFjson('["@plus",["@times",2,3],4]'),'["@plus", ["@times", 2, 3], 4]');
assert.equal(formatNice('{"a":[1,2],"b":3}'),'{"a": [1, 2], "b": 3}');
assert.deepEqual(JSON.parse(formatFjson(JSON.stringify(Array.from({length:100},(_,i)=>i)),40)),Array.from({length:100},(_,i)=>i));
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
  get parentElement(){return this.parent;}
  get firstChild(){return this.children[0]??null;}
  get classList(){return {
    toggle:(name,on)=>{const classes=new Set(this.className.split(/\s+/).filter(Boolean));if(on)classes.add(name);else classes.delete(name);this.className=[...classes].join(' ');},
    add:name=>this.classList.toggle(name,true),remove:name=>this.classList.toggle(name,false)
  };}
  append(...children) { for(const child of children){child.parent=this;this.children.push(child);} }
  remove() { if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  focus() {}
  click() { this.clicked = true; return (this.listeners.get('click')??this.onclick)?.(); }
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
  if(elements.has('#results-grid'))elements.get('#results-grid').getBoundingClientRect=()=>({width:200,height:230});
  if (elements.has('#upper-pane-count')) elements.get('#upper-pane-count').value = '3';
  if (elements.has('#lower-pane-count')) elements.get('#lower-pane-count').value = '1';
  globalThis.document = {
    querySelector: selector => elements.get(selector)??elements.created.find(e=>'#'+e.id===selector),
    querySelectorAll: () => [],
    createTextNode: value => {const e=new Element('#text');e.textContent=value;return e;},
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
  '#tabs','#output','#output-count','#status','.statusbar','#binding-info','#line-count',
  '#editor-grid','#definitions','#definitions-count','#workarea','#output-pane','#splitter',
  '#new-menu','#new-menu-button','#new-menu-content','#new-nice-primary','#new-code','#new-nice','#new-script','#new-fjr','#new-data','#new-results','#new-info','#new-terminal','#new-html','#apps-menu','#apps-menu-button','#apps-menu-content','#app-j-diffusion-lab','#app-j-pde-diffusion','#app-j-pde-burgers','#app-j-pde-kdv','#app-handbook-gallery','#app-smollm','#app-agent','#app-function-explorer','#app-lorenz-explorer','#app-mandelbrot-explorer','#user-apps','#app-preview-editor','#app-register-editor','#app-update-editor','#app-app-manager','#app-workspace','#app-save-workspace','#compute-menu','#compute-menu-button','#compute-menu-content',
  '#examples-menu','#examples-menu-button','#examples-menu-content','#code-menu','#code-menu-button','#code-menu-content','#shell-menu','#shell-menu-button','#shell-menu-content',
  '#tutorial-menu','#tutorial-menu-button','#tutorial-menu-content','#tutorial-panel','#tutorial-title','#tutorial-progress','#tutorial-body',
  '#tutorial-close','#tutorial-prev','#tutorial-next','#tutorial-run','#file-input','#open-weights','#close-weights','#weights-input','#open-stream-weights','#prepare-weights','#discard-weights','#run-llm-step','#generate-text','#stop-generation','#open-tokenizer','#close-tokenizer','#tokenizer-input',
  '#format-json','#format-code','#to-nice','#to-fjson','#docs-open','#handbook-open','#about-open','#about-panel','#about-close',
  '#results-grid','#lower-tabs','#upper-pane-count','#lower-pane-count','#lower-empty','#terminal-pane','#terminal-body','#html-pane','#html-preview','#definitions-pane','#execution-backend','#backend-info','#wasm-code','#open-data','#save-data','#webgpu-check','#gpu-transformer-check','#gpu-init','#gpu-read','#gpu-close','#settings-open','#settings-panel','#settings-close','#font-size','#format-width','#reset-widths','#theme-dark','#theme-light','#recovery-save','#recovery-restore','#recovery-clear',
  ...['layout','format','file','help','misc'].flatMap(id=>['#'+id+'-menu-content','#'+id+'-menu-button']),
  '#layout-auto',...Array.from({length:12},(_,i)=>'#layout-'+(i+1)),
  '#run','#open','#save','#reset','#clear-output'
];
const pageSource = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
assert.match(pageSource,/id="lower-tabs"/);
assert.match(pageSource,/id="upper-pane-count"/);
assert.match(pageSource,/id="lower-pane-count"/);
const styleSource = readFileSync(new URL('../web/style.css', import.meta.url), 'utf8');
assert.match(pageSource,/id="editor-grid"/);
assert.match(pageSource,/id="studio-version">0\.5\.1</);
assert.match(pageSource,/id="core-version">0\.3</);
assert.match(pageSource,/id="execution-backend"[^>]*>[\s\S]*?<option value="auto" selected>/);
assert.match(pageSource,/id="apps-menu-content"[\s\S]*?<button id="app-j-diffusion-lab"/);
assert.match(pageSource,/Studio release 0\.5\.1 · 2026-12-16/);
assert.match(pageSource,/id="release-notes"[\s\S]*FJScript[\s\S]*Session Recovery[\s\S]*Burgers and KdV[\s\S]*Agent panel/);
assert.match(pageSource,/ide_programming_handbook\.md/);
assert.match(pageSource,/blob\/main\/PLAN\.md/);
assert.ok(readFileSync(new URL('../web/app.mjs',import.meta.url),'utf8').includes('const llmDecoderSource='+JSON.stringify(readFileSync(new URL('../compiler/wasm/llama-decoder.fjnice',import.meta.url),'utf8'))+';'));
assert.match(pageSource,/id="editor-grid"[\s\S]*id="splitter"[\s\S]*id="output-pane"[\s\S]*id="definitions-pane"/);
assert.doesNotMatch(pageSource,/id="(?:run-shell|shell-pane|data-pane|column-splitter|editor-splitter)"/);
assert.match(styleSource,/\.workarea\s*\{[^}]*grid-template-rows:/);

async function checkIde(elements) {
  const get=id=>document.querySelector('#'+id), tabs=get('tabs'), output=get('output');
  const pane=()=>get('editor-grid').children.find(p=>p.className==='editor-pane active');
  const editor=()=>pane()?.children[1]?.children[1];
  const helpBody=()=>pane()?.children[2];
  const helpSearch=()=>pane()?.children[1]?.children[2];
  const result=()=>output.children.at(-1).children[1].textContent;
  const select=i=>tabs.children[i].children[0].click();
  const type=()=>tabs.children.find(s=>s.children[0].attributes.get('aria-selected')==='true')?.dataset.type;
  const edit=text=>{editor().value=text;editor().listeners.get('input')();};
  const run=()=>get('run').click();
  const create=id=>{const menu=id==='app-workspace'?'new':id==='app-save-workspace'?'file':id.startsWith('app-')?'apps':'new';get(menu+'-menu-button').click();assert.equal(get(menu+'-menu-content').hidden,false);get(id).click();assert.equal(get(menu+'-menu-content').hidden,true);};
  const choose=(menu,id)=>{
    get('help-menu-button').click();
    get('examples-menu-button').click();
    get(menu+'-menu-button').click();
    const content=get(menu+'-menu-content');
    assert.equal(content.hidden,false);
    const button=content.children.flatMap(s=>s.children).find(c=>c.dataset.example===id);
    assert.ok(button,id);button.click();assert.equal(content.hidden,true);
  };
  assert.deepEqual(tabs.children.map(s=>s.dataset.type),['fjson','fjdata','fjson']);
  assert.equal(type(),'fjson');run();assert.equal(result(),'42');
  create('app-smollm');assert.equal(type(),'LLM');assert.equal(get('run').disabled,true);
  const findLlm=(root,role)=>root.dataset.llm===role?root:root.children.map(c=>findLlm(c,role)).find(Boolean);
  assert.equal(findLlm(pane(),'generate').disabled,true);
  await findLlm(pane(),'load').click();
  assert.match(findLlm(pane(),'status').textContent,/Select exactly/);
  create('app-smollm');assert.equal(tabs.children.filter(t=>t.dataset.type==='LLM').length,1);
  tabs.children.find(t=>t.dataset.type==='LLM').children[1].click();select(0);
  get('lower-info').click();assert.equal(get('definitions-pane').hidden,false);assert.equal(get('output-pane').hidden,true);assert.equal(get('run').disabled,false);
  get('lower-html').click();assert.equal(get('html-pane').hidden,false);assert.equal(type(),'fjson');
  get('lower-results').click();assert.equal(get('output-pane').hidden,false);
  get('new-terminal').click();assert.equal(get('lower-terminal-2').attributes.get('aria-selected'),'true');
  get('lower-terminal-2').parentElement.children[1].click();assert.equal(get('lower-terminal-2').parentElement.parent.children.includes(get('lower-terminal-2').parentElement),false);
  get('lower-info').parentElement.children[1].click();get('new-info').click();
  assert.equal(get('lower-info').attributes.get('aria-selected'),'true');get('lower-results').click();
  get('upper-pane-count').value='2';get('upper-pane-count').listeners.get('change')();
  assert.equal(get('editor-grid').children.filter(p=>p.className.startsWith('editor-pane')&&!p.hidden).length,2);
  const vertical=get('editor-grid').children.find(p=>p.className==='vertical-splitter');
  assert.ok(vertical);const before=get('editor-grid').style.values.get('--pane-columns');
  vertical.listeners.get('keydown')({key:'ArrowRight',preventDefault(){}});
  assert.notEqual(get('editor-grid').style.values.get('--pane-columns'),before);
  get('upper-pane-count').value='1';get('upper-pane-count').listeners.get('change')();assert.equal(get('editor-grid').children.filter(p=>p.className.startsWith('editor-pane')&&!p.hidden).length,1);
  get('upper-pane-count').value='3';get('upper-pane-count').listeners.get('change')();
  get('settings-open').click();assert.equal(get('settings-panel').hidden,false);get('settings-close').click();
  get('about-open').click();assert.equal(get('about-panel').hidden,false);
  get('about-close').click();assert.equal(get('about-panel').hidden,true);
  select(1);edit('{"answer":73,"literal":["@plus",1,2]}');run();
  assert.deepEqual(JSON.parse(result()),{answer:73,literal:['@plus',1,2]});
  assert.equal(get('to-nice').disabled,true);
  select(0);edit('["@plus",["@get","@data","answer"],1]');run();assert.equal(result(),'74');
  select(2);edit('["@get","@data","literal"]');run();assert.deepEqual(JSON.parse(result()),['@plus',1,2]);
  select(0);assert.match(editor().value,/@get/);edit('{"@n":41}');run();assert.equal(result(),'41');
  assert.ok(get('definitions').children.some(r=>r.dataset.name==='@n'));
  select(2);edit('["@plus","@n",1]');run();assert.equal(result(),'42');
  create('new-data');assert.equal(type(),'fjdata');edit('{"answer":7}');run();
  assert.match(pane().children[0].children[1].textContent,/@data2/);
  select(0);edit('["@get","@data2","answer"]');run();assert.equal(result(),'7');
  select(3);edit('[1,]');run();assert.match(result(),/SyntaxError/);
  select(0);run();assert.match(result(),/SyntaxError/);
  select(3);edit('{"answer":7}');
  get('file-input').files=[{name:'extra.json',text:async()=> '{"answer":12}'}];
  await get('file-input').listeners.get('change')();
  assert.equal(editor().value,'{"answer":12}');get('save').click();
  assert.equal(elements.created.filter(n=>n.tag==='a').at(-1).download,'extra.json');
  select(0);run();assert.equal(result(),'12');
  tabs.children[3].children[1].click();run();assert.match(result(),/ResolutionError/);
  create('new-code');assert.equal(type(),'fjson');edit('{"@n":9}');run();
  create('new-nice');assert.equal(type(),'fjnice');edit('n .+. 1');run();assert.equal(result(),'10');
  get('to-fjson').click();assert.equal(type(),'fjson');run();assert.equal(result(),'10');
  get('to-nice').click();assert.equal(type(),'fjnice');run();assert.equal(result(),'10');
  create('new-fjr');assert.equal(type(),'fjr');edit('2 + 3 * 4');run();assert.equal(result(),'14');
  assert.equal(get('to-nice').disabled,false);
  assert.equal(get('to-fjson').disabled,false);
  get('to-fjson').click();assert.equal(type(),'fjson');run();assert.equal(result(),'14');
  create('new-fjr');edit('sqrt(16)');run();assert.equal(result(),'4');
  get('to-nice').click();assert.equal(type(),'fjnice');run();assert.equal(result(),'4');
  create('new-fjr');edit('x <- 2; x + 3');run();assert.equal(result(),'5');
  create('new-code');assert.equal(type(),'fjson');edit('["@plus","@n",2]');
  editor().listeners.get('keydown')({key:'Enter',ctrlKey:true,preventDefault(){}});assert.equal(result(),'11');
  create('new-nice');assert.equal(type(),'fjnice');edit('sq := x -> x .*. x');run();
  edit('map(sq, range(5))');get('format-code').click();run();assert.deepEqual(JSON.parse(result()),[0,1,4,9,16]);
  get('to-fjson').click();assert.equal(type(),'fjson');run();assert.deepEqual(JSON.parse(result()),[0,1,4,9,16]);
  get('to-nice').click();assert.equal(type(),'fjnice');run();
  assert.deepEqual(JSON.parse(result()),[0,1,4,9,16]);
  select(0);choose('code','get_data');run();assert.equal(result(),'74');
  choose('code','logic_match');run();assert.deepEqual(JSON.parse(result()),['Fred']);
  select(1);assert.deepEqual(JSON.parse(editor().value),JSON.parse(readFileSync(new URL('../examples/fred.json',import.meta.url),'utf8')));
  select(0);choose('code','graph_refs');run();assert.deepEqual(JSON.parse(result()),['Winchester']);
  choose('code','map_squares');run();assert.deepEqual(JSON.parse(result()),[1,4,9,16,25]);
  choose('code','list_ast');run();assert.deepEqual(JSON.parse(result()),['@plus',41,1]);
  choose('code','j_fork');run();assert.equal(result(),'35');get('reset').click();run();assert.equal(result(),'35');
  choose('tutorial','tour_hello');assert.match(get('tutorial-body').innerHTML,/<strong>Willkommen!<\/strong>/);
  get('tutorial-next').click();assert.match(get('tutorial-title').textContent,/Datenarrays/);
  get('tutorial-prev').click();get('tutorial-run').click();assert.equal(result(),'"Hallo fjson!"');
  choose('tutorial','tour_modules');get('tutorial-run').click();assert.equal(result(),'42');
  choose('tutorial','tour_j_mean');get('tutorial-run').click();assert.equal(result(),'4');
  choose('shell','Quadratwurzel');assert.equal(type(),'fjson');assert.equal(editor().value,'["@sqrt",144]');run();assert.equal(result(),'12');
  get('docs-open').click();assert.equal(type(),'Reference');assert.equal(get('run').disabled,true);assert.match(helpBody().innerHTML,/@map/);
  get('docs-open').click();assert.equal(type(),'Reference');assert.match(helpBody().innerHTML,/@map/);
  helpSearch().value='Unifikation';helpSearch().listeners.get('input')();assert.match(helpBody().innerHTML,/@unify/);
  get('handbook-open').click();assert.match(helpBody().innerHTML,/https:\/\/jamitzky\.github\.io\/fjson\/handbook\//);
  assert.equal(helpBody().children.at(-1).textContent,'Handbook hier lesen');
  helpBody().children.at(-1).click();
  const handbookFrame=helpBody().children.at(-1);
  assert.equal(handbookFrame.tag,'iframe');
  assert.equal(handbookFrame.src,'https://jamitzky.github.io/fjson/handbook/');
  assert.equal(handbookFrame.attributes.get('sandbox'),'allow-popups allow-popups-to-escape-sandbox');
  choose('code','nice_Grundlagen_1');run();assert.equal(result(),'3');
  create('new-nice');edit('doku("map")');run();assert.equal(JSON.parse(result()).name,'@map');
  edit('doku("render@dom")');run();assert.equal(JSON.parse(result()).name,'@render@dom');
  edit('node@dom("p",{},["hello"])');run();assert.equal(JSON.parse(result()).tag,'p');
  edit('node@dom("script",{},[])');run();assert.match(result(),/EvaluationError/);
  const splitter=get('splitter');
  splitter.listeners.get('pointerdown')({clientY:300,pointerId:1});
  splitter.listeners.get('pointermove')({clientY:250,pointerId:1});
  assert.equal(get('workarea').style.values.get('--output-height'),'280px');
  splitter.listeners.get('pointerup')({pointerId:1});
  splitter.listeners.get('keydown')({key:'ArrowDown',preventDefault(){}});
  assert.equal(get('workarea').style.values.get('--output-height'),'256px');
  get('reset').click();assert.equal(get('definitions-count').textContent,'0');edit('n');run();assert.match(result(),/ResolutionError/);
  get('clear-output').click();assert.equal(get('output-count').textContent,'0 Einträge');
  while(tabs.children.length)tabs.children[0].children[1].click();
  assert.equal(get('run').disabled,true);assert.equal(pane(),undefined);
  create('new-code');assert.equal(type(),'fjson');run();assert.equal(result(),'3');
  const appSource=JSON.stringify({
    id:'test-counter',name:'Test Counter',version:'1.0',permissions:[],initialState:0,
    view:['@function',['@s'],{type:'column',children:[{type:'text',text:'@s'},{type:'button',text:'Increment',action:'inc'}]}],
    update:['@function',['@s','@event'],['@plus','@s',1]]
  });
  edit(appSource);
  create('app-preview-editor');assert.equal(type(),'App');
  const find=(node,predicate)=>predicate(node)?node:node.children.map(c=>find(c,predicate)).find(Boolean);
  assert.equal(find(pane(),n=>n.textContent==='0').textContent,'0');
  find(pane(),n=>n.tag==='button'&&n.textContent==='Increment').click();
  assert.ok(find(pane(),n=>n.textContent==='1'));
  tabs.children.at(-1).children[1].click();assert.equal(type(),'fjson');
  await get('app-register-editor').click();
  assert.equal(get('user-apps').children.length,1);
  get('user-apps').children[0].click();assert.equal(type(),'App');
  assert.ok(find(pane(),n=>n.textContent==='0'));
  create('app-app-manager');
  find(pane(),n=>n.tag==='button'&&n.textContent==='Edit source').click();
  assert.equal(type(),'fjson');edit(appSource.replace('Test Counter','Counter v2'));
  await get('app-update-editor').click();assert.equal(get('user-apps').children[0].textContent,'Counter v2');
  create('app-app-manager');find(pane(),n=>n.tag==='button'&&n.textContent==='Remove…').click();
  await find(pane(),n=>n.tag==='button'&&n.textContent==='Confirm removal').click();
  assert.equal(get('user-apps').children.length,0);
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
  document: globalThis.document, URL, Blob, setTimeout, performance: globalThis.performance,
});
await checkIde(offline);
console.log('Offline-IDE: Einzeldatei, Build-Gleichheit und dieselben Funktionen geprüft');
