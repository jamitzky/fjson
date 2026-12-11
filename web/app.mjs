import { Closure, Goal, Interpreter, LogicVar, parseJson } from '../js/fjson.mjs';
import { fredData, refsData, showcaseGroups, shellGroups, lessonSource } from './showcase.mjs';
import { tutorialGroups, tutorialSteps } from './tutorial.mjs';
import { ModuleLoader } from '../js/modules.mjs';
import { jModuleSource } from './j-library.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../studio/fjnice.mjs';
import { niceExamples, niceHandbook, niceDocs, studioDoku } from '../studio/help.mjs';

import { createDomAdapter, paintDomPreview } from './dom.mjs';

import { runWasmExpression } from '../compiler/wasm/compiler.mjs';
import { compileMatrixMultiply, matrixShape, matrixReference } from '../compiler/wasm/matrix.mjs';
import { createTensorArena, openSafeTensors, openSafeTensorBlob, stageSafeTensorWeights, createByteBPE, smol135Plan, generateTokenSequence, createGpuTensorArena } from '../compiler/wasm/tensor.mjs';

const byId = id => document.querySelector('#' + id);
const tabStrip = byId('tabs');
const editorGrid = byId('editor-grid');
const newMenu = byId('new-menu');
const newMenuButton = byId('new-menu-button');
const newMenuContent = byId('new-menu-content');
const rootMenus = ['file','new','format','misc','help'].map(id=>[byId(id+'-menu-content'),byId(id+'-menu-button')]);
const helpMenus = ['code','shell','tutorial','layout'].map(id=>[byId(id+'-menu-content'),byId(id+'-menu-button')]);
const output = byId('output');
const outputCount = byId('output-count');
const status = byId('status');
const statusbar = document.querySelector('.statusbar');
const bindingInfo = byId('binding-info');
const lineCount = byId('line-count');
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
let wasmOriginal = new Map(interpreter.global.values), executionBackend='interpreter';
let moduleLoader = new ModuleLoader(interpreter, { j: jModuleSource });
let tabs = [];
let active = null;
let visibleTabs = [];
let recency = [];
let builtinBindings = new Map(interpreter.global.values);
let nextId = 1;
const tabCounts = new Map();
let dataCount = 0;
let outputEntries = 0;
let outputHeight = 230;
let drag = null;
let tutorialIndex = 0;
let requestedLayout = 'auto';
let formatWidth = 88;
const paneWeights = new Map();
let splitters = [], splitKey = '';
let pendingFileMode = null;
let pendingFileTab = null;
const previewTab={id:0,kind:'html',label:'HTML',domTree:{tag:'div',attrs:{},children:[]},view:null};
let lowerSelection='results';
function selectLower(name){
  lowerSelection=name;
  for(const [key,pane] of [['results','output-pane'],['info','definitions-pane'],['html','html-pane']]){
    byId(pane).hidden=key!==name;
    const button=byId('lower-'+key);
    button.setAttribute('aria-selected',String(key===name));
    button.tabIndex=key===name?0:-1;
  }
}
function initPreview(){
  if(previewTab.view)return;
  const host=byId('html-preview');
  const shadow=host.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=':host{display:block;color:#182230;background:#fff;overflow:auto;min-height:0;flex:1} .preview{padding:16px;overflow-wrap:anywhere;font:15px system-ui} svg{max-width:100%;height:auto} button,input,select{font:inherit} table{border-collapse:collapse} td,th{border:1px solid #ccc;padding:4px}';
  const root=document.createElement('div');root.className='preview';shadow.append(style,root);previewTab.view={previewRoot:root};
}
const domAdapter=createDomAdapter({target:()=>previewTab,paint:tab=>{initPreview();paintDomPreview(tab.view.previewRoot,tab.domTree,event=>domAdapter.dispatch(tab,event));selectLower('html');},accepts:(fn,n)=>interpreter.accepts(fn,n),invoke:(tab,fn,event)=>{try{interpreter.steps=0;const result=interpreter.invoke(fn,[event],0);appendOutput(tab,format(result),false);renderDefinitions();}catch(e){appendOutput(tab,e.name+': '+e.message,true);setStatus(e.message,true);selectLower('results');}},onError:e=>setStatus(e.message,true)});
for(const name of ['results','info','html']){
  const button=byId('lower-'+name);
  button.addEventListener('click',()=>selectLower(name));
  button.addEventListener('keydown',e=>{const names=['results','info','html'];const i=names.indexOf(name);let next;if(e.key==='ArrowRight')next=names[(i+1)%3];else if(e.key==='ArrowLeft')next=names[(i+2)%3];else if(e.key==='Home')next=names[0];else if(e.key==='End')next=names[2];else return;e.preventDefault();selectLower(next);byId('lower-'+next).focus?.();});
}
selectLower('results');
const studioMatrixDoc={name:'@matmul@linalg',module:'linalg',kind:'function',arity:2,desc:'Checked f64 matrix multiplication, rectangular numeric arrays',pure:true,effects:[]};
function studioMatrixMultiply(a,b){
 const [m,k,n]=matrixShape(a,b);
 // Explicit host operation charges work against the existing step budget.
 const cost=2*m*k*n+m*k+k*n+m*n;
 if(interpreter.steps+cost>interpreter.maxSteps){interpreter.steps=interpreter.maxSteps;interpreter.tick(0);}
 interpreter.steps+=cost;
 if(executionBackend==='auto'&&typeof WebAssembly!=='undefined'){
   const t=performance.now();
   try{
     const c=compileMatrixMultiply(m,k,n),fn=c.instantiate(),compileMs=performance.now()-t,start=performance.now(),value=fn.run(a,b);
     byId('backend-info').textContent='WebAssembly matrix multiply · '+m+'×'+k+'×'+n+' · '+c.binary.length+' bytes · compile '+compileMs.toFixed(3)+' ms · execute '+(performance.now()-start).toFixed(3)+' ms';
     return value;
   }catch(e){if(!(e instanceof WebAssembly.CompileError||e instanceof WebAssembly.LinkError||e instanceof WebAssembly.RuntimeError))throw e;}
 }
 byId('backend-info').textContent='JavaScript matrix reference';
 return matrixReference(a,b);
}
let gpuArena=null,gpuVersion=0;
function requireGpu(){if(!gpuArena)throw Error('Initialize WebGPU arena first');return gpuArena;}
function closeGpu(){gpuVersion++;gpuArena?.close();gpuArena=null;}
let localTokenizer=null,tokenizerVersion=0,generationActive=false,generationVersion=0;
function requireTokenizer(){if(!localTokenizer)throw Error('load a local tokenizer.json first');return localTokenizer;}
let loadedWeights=null,streamedWeights=null,preparedWeights=new Map(),weightLoadVersion=0,weightFileMode='eager',weightImportBudget=null,llmRunBudget=null,preparingWeights=false;
function discardPrepared(){for(const h of preparedWeights.values())if(tensorArena.isHandle(h))tensorArena.release(h);preparedWeights.clear();}
function takePreparedMany(names){if(!Array.isArray(names)||!names.length||names.length>512||new Set(names).size!==names.length||names.some(n=>typeof n!=='string'||!preparedWeights.has(n)||!tensorArena.isHandle(preparedWeights.get(n))))throw Error('missing or duplicate prepared weights');return names.map(takePrepared);}
function takePrepared(name){const h=preparedWeights.get(name);if(!h||!tensorArena.isHandle(h))throw Error('weight not prepared or already taken');preparedWeights.delete(name);return h;}
function requireWeights(){if(!loadedWeights)throw Error('load a local safetensors file first');return loadedWeights;}
const tensorArena=createTensorArena({maxBytes:256*1024*1024,maxHandles:1024,charge:n=>{if(weightImportBudget!==null){if(n>weightImportBudget)throw RangeError('weight preparation work limit');weightImportBudget-=n;return;}if(llmRunBudget!==null){if(n>llmRunBudget)throw RangeError('LLM step work limit');llmRunBudget-=n;return;}if(interpreter.steps+n>interpreter.maxSteps){interpreter.steps=interpreter.maxSteps;interpreter.tick(0);}interpreter.steps+=n;}});
const tensorBindings=[
 ['tensor',1,'Create persistent f64 tensor',x=>tensorArena.create(x)],
 ['json',1,'Copy tensor to JSON',h=>tensorArena.json(h)],
 ['shape',1,'Tensor dimensions',h=>tensorArena.shape(h)],
 ['reshape',2,'Share storage with new shape',(h,s)=>tensorArena.reshape(h,s)],
 ['matmul',2,'Multiply tensors in shared WASM memory',(a,b)=>tensorArena.matmul(a,b)],
 ['map',2,'Compile a pure numeric closure over tensor elements',(fn,h)=>{
   if(!(fn instanceof Closure)||fn.names.length!==1||fn.defaults!==null)throw TypeError('map@wasm requires a unary positional numeric closure');
   return tensorArena.mapCompiled(h,['@function',fn.names,fn.body],deps=>{
     for(const name of deps)if(!wasmOriginal.has(name)||fn.environment.resolve(name)!==wasmOriginal.get(name))throw TypeError('tensor map operator binding changed: '+name);
   });
 }],
 ['reduce',3,'Ordered checked tensor reduction',(fn,h,initial)=>{
   const name=['@plus','@minus','@times','@divide','@min','@max'].find(n=>wasmOriginal.get(n)===fn);
   if(!name)throw TypeError('reduce@wasm requires an original numeric binary operator');
   return tensorArena.reduceCompiled(h,name,initial);
 }],
 ['add',2,'Broadcasted tensor addition',(a,b)=>tensorArena.binary(a,b,'add')],
 ['sub',2,'Broadcasted tensor subtraction',(a,b)=>tensorArena.binary(a,b,'sub')],
 ['mul',2,'Broadcasted tensor multiplication',(a,b)=>tensorArena.binary(a,b,'mul')],
 ['div',2,'Broadcasted tensor division',(a,b)=>tensorArena.binary(a,b,'div')],
 ['softmax',1,'Stable softmax along last axis',h=>tensorArena.softmax(h)],
 ['layernorm',2,'Population layer normalization along last axis',(h,eps)=>tensorArena.layerNorm(h,eps)],
 ['rmsnorm',2,'Root mean square normalization along the last axis',(h,eps)=>tensorArena.rmsNorm(h,eps)],
 ['rope',3,'Split-half rotary positional embedding with offset and theta',(h,offset,theta)=>tensorArena.rope(h,offset,theta)],
 ['silu',1,'Stable elementwise SiLU activation',h=>tensorArena.silu(h)],
 ['swiglu',2,'Fused SiLU(gate) times up for identical projected shapes',(g,u)=>tensorArena.swiGLU(g,u)],
 ['attention',3,'Scaled dot-product attention for rank-two Q, K, V',(q,k,v)=>tensorArena.attention(q,k,v)],
 ['causalattention',3,'Causal scaled dot-product attention with equal query and key lengths',(q,k,v)=>tensorArena.attention(q,k,v,true)],
 ['batchmatmul',2,'Broadcasted batched matrix multiply in shared WASM memory',(a,b)=>tensorArena.batchMatmul(a,b)],
 ['splitheads',2,'Split token-major projected embeddings into head-major tensors',(h,n)=>tensorArena.splitHeads(h,n)],
 ['mergeheads',1,'Concatenate head-major tensors into token-major embeddings',h=>tensorArena.mergeHeads(h)],
 ['multiheadattention',3,'Attention over independent heads in rank-three or rank-four tensors',(q,k,v)=>tensorArena.multiHeadAttention(q,k,v)],
 ['causalmultiheadattention',3,'Causal attention over independent heads',(q,k,v)=>tensorArena.multiHeadAttention(q,k,v,true)],
 ['gqa',3,'Grouped query attention with shared KV heads',(q,k,v)=>tensorArena.groupedAttention(q,k,v)],
 ['causalgqa',3,'Causal grouped query attention with equal sequence lengths',(q,k,v)=>tensorArena.groupedAttention(q,k,v,true)],
 ['kvcreate',2,'Reserve KV cache with key shape [H,C,D] or [B,H,C,D] and value dimension',(s,d)=>tensorArena.kvCreate(s,d)],
 ['kvcreate32',2,'Reserve FP32 KV cache with key shape [H,C,D] or [B,H,C,D]',(s,d)=>tensorArena.kvCreate(s,d,'F32')],
 ['kvappend',3,'Append projected keys and values to cache; return new length',(h,k,v)=>tensorArena.kvAppend(h,k,v)],
 ['kvinfo',1,'Return KV cache length, capacity and shapes',h=>tensorArena.kvInfo(h)],
 ['kvattention',2,'Causal GQA over cache for latest query suffix',(q,h)=>tensorArena.kvAttention(q,h)],
 ['kvclear',1,'Reset KV cache length without releasing capacity',h=>tensorArena.kvClear(h)],
 ['kvfree',1,'Release KV cache and reserved memory',h=>tensorArena.kvFree(h)],
 ['embedding',2,'Gather token embedding rows by zero-based token IDs',(h,ids)=>tensorArena.embedding(h,ids)],
 ['lastargmax',1,'Greedy token ID from final logits row; lowest ID wins ties',h=>tensorArena.lastArgmax(h)],
 ['weightinfo',0,'List metadata of the locally loaded safetensors file',()=>streamedWeights?streamedWeights.info():requireWeights().info()],
 ['loadweight',1,'Import a named weight into FP64 arena storage',name=>requireWeights().load(tensorArena,name)],
 ['loadweighttranspose',1,'Import and transpose rank-two checkpoint weight into FP64',name=>requireWeights().load(tensorArena,name,true)],
 ['loadcompact',1,'Import F32, F16 or BF16 weights in compact source precision',name=>requireWeights().loadCompact(tensorArena,name)],
 ['loadcompacttranspose',1,'Import and transpose compact floating-point weights',name=>requireWeights().loadCompact(tensorArena,name,true)],
 ['cast',2,'Convert tensor to F32 or F64 storage',(h,d)=>tensorArena.cast(h,d)],
 ['quantize',2,'Symmetric per-output-column Q4 or Q8 weight quantization',(h,b)=>tensorArena.quantize(h,b)],
 ['mixedmatmul',2,'Compiled SIMD or scalar F32 matmul; F16 reference fallback',(a,b)=>tensorArena.compiledMixedMatmul(a,b)],
 ['mixedmatmulref',2,'Tiled JavaScript reference F32 matmul',(a,b)=>tensorArena.mixedMatmul(a,b)],
 ['mixedmatmulscalar',2,'Compiled scalar F32 matmul; F16 reference fallback',(a,b)=>tensorArena.compiledMixedMatmul(a,b,false)],
 ['tensorinfo',1,'Tensor dtype, dimensions and allocated bytes',h=>tensorArena.tensorInfo(h)],
 ['preparedweights',0,'List prepared weight names, dtypes and shapes',()=>Array.from(preparedWeights,([name,h])=>({name,...tensorArena.tensorInfo(h)}))],
 ['takeweight',1,'Transfer a prepared tensor handle to the program once',name=>takePrepared(name)],
 ['takeweights',1,'Atomically transfer a list of prepared weights in requested order',names=>takePreparedMany(names)],
 ['tiedlogits',2,'Compute last-token logits using shared F32 embedding table',(h,w)=>tensorArena.tiedLogits(h,w)],
 ['kvposition',1,'Check all layer cache positions and available capacity',c=>tensorArena.cachePosition(c)],
 ['tokenizerinfo',0,'Inspect local ByteLevel BPE tokenizer',()=>requireTokenizer().info()],
 ['encode',1,'Encode text using local BPE tokenizer',text=>requireTokenizer().encode(text)],
 ['decode',2,'Decode token IDs, optionally skip special tokens',(ids,skip)=>requireTokenizer().decode(ids,skip)],
 ['smolplan',2,'Validate SmolLM2-135M config and checkpoint, return weight manifest',(config,bits)=>smol135Plan(config,streamedWeights?streamedWeights.info():requireWeights().info(),bits)],
 ['transpose',1,'Transpose rank-two tensor',h=>tensorArena.transpose(h)],
 ['free',1,'Release tensor handle',h=>tensorArena.release(h)],
 ['stats',0,'Tensor arena memory usage',()=>tensorArena.stats()],
 ['gpuupload',1,'Upload F32/BF16/Q8/Q4 rank-two CPU tensor to persistent GPU memory',h=>requireGpu().upload(tensorArena.gpuSnapshot(h))],
 ['gpumatmul',2,'Dispatch generated WGSL mixed precision matrix multiplication',(a,b)=>requireGpu().matmul(a,b)],
 ['gpuinfo',1,'GPU tensor metadata',h=>requireGpu().info(h)],
 ['gpufree',1,'Release GPU tensor after queued work completes',h=>requireGpu().release(h)],
 ['gpustats',0,'GPU arena memory and queue usage',()=>requireGpu().stats()]
];
function installDomBindings(){
  for(const [name,arity,,fn] of tensorBindings)interpreter.registerStudioNative('@'+name+'@wasm',arity,fn);
  interpreter.registerStudioNative('@matmul@linalg',2,studioMatrixMultiply);
  for(const [name,arity,desc,fn,pure] of domAdapter.functions){interpreter.registerStudioNative('@'+name+'@dom',arity,fn);}
  // The host extends documentation locally; the portable registry is untouched.
  const docs=domAdapter.functions.map(([name,arity,desc,,pure])=>({name:'@'+name+'@dom',module:'dom',kind:'function',arity,desc,pure,effects:pure?[]:['studio.dom']})).concat([studioMatrixDoc],tensorBindings.map(([name,arity,desc])=>({name:'@'+name+'@wasm',module:'wasm',kind:'function',arity,desc,pure:false,effects:['studio.tensor']})));
  interpreter.extendStudioDoku((baseDoku,...args)=>{const q=typeof args[0]==='string'?args[0]:'';const key=q.startsWith('@')?q:'@'+q;const found=docs.find(d=>d.name===key);if(found&&args.length===1)return found;const base=baseDoku(...args);if(!args.length&&Array.isArray(base))return [...base,...docs.map(d=>d.name)];if(q==='suche'&&typeof args[1]==='string'&&Array.isArray(base))return [...base,...docs.filter(d=>(d.name+' '+d.desc).toLowerCase().includes(args[1].toLowerCase())).map(d=>d.name)];return base;});
  builtinBindings=new Map(interpreter.global.values);
}
installDomBindings();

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

const niceTokenPattern = /"(?:\\.|[^"\\])*"|\.[+*/-]\.|\.[A-Za-z_][\w@]*\.|:=|->|==|!=|<=|>=|[+*/^<>-]|![A-Z]\w*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b[A-Za-z_][\w@]*\b|[{}:\[\](),|]/g;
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
    } else if (/^\d/.test(token)) kind = 'number';
    else if (/^(true|false|null|do|let|letrec|end)$/.test(token)) kind = 'literal';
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

function updateCode(tab) {
  const view = tab?.view;
  if (!view?.source) return;
  view.highlight.innerHTML = colorize(view.source.value, tab.language === 'nice');
  view.highlight.scrollTop = view.source.scrollTop;
  view.highlight.scrollLeft = view.source.scrollLeft;
  if (active === tab) updateLineCount(view.source);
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
    slot.className = tab === active ? 'tab-slot active' : visibleTabs.includes(tab) ? 'tab-slot selected' : 'tab-slot';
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
    icon.textContent = tab.kind === 'data' ? '{}' : tab.kind === 'shell' ? '›_' : tab.kind === 'docs' ? '?' : '◇';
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
  return tab.kind === 'docs' ? 'Doku' : tab.kind === 'data' ? 'json-data' :
    (tab.language === 'nice' ? 'fjnice' : 'fjson') + (tab.kind === 'shell' ? '-shell' : '');
}

function paneCapacity() {
  const width = editorGrid.getBoundingClientRect().width || 390;
  const max = Math.max(1,Math.floor(width/220));
  return requestedLayout==='auto'?Math.max(1,Math.floor(width/420)):Math.min(max,Number(requestedLayout));
}

function syncToolbar() {
  const executable = !!active && active.kind !== 'docs';
  for (const id of ['run','save','open']) byId(id).disabled = !executable;
  byId('format-json').disabled = !executable || active.language === 'nice';
  byId('format-code').disabled = !executable || active.language !== 'nice';
  byId('to-nice').disabled = !executable || active.kind === 'data' || active.language === 'nice';
  byId('to-fjson').disabled = !executable || active.kind === 'data' || active.language !== 'nice';
  byId('save-data').disabled = !tabs.some(t=>t.kind==='data');
  if (active?.view?.source) updateLineCount(active.view.source);
  else lineCount.textContent = active ? 'Dokumentation' : 'Kein Tab';
}

function applyPaneWidths() {
  const n=visibleTabs.length;
  const weights=paneWeights.get(n)??Array.from({length:n},()=>1/n);
  const columns=[];
  for(let i=0;i<n;i++){if(i)columns.push('7px');columns.push('minmax(0,'+weights[i]+'fr)');}
  editorGrid.style.setProperty('--pane-columns',columns.join(' ')||'minmax(0,1fr)');
}
function resizePair(index, delta, initial) {
  const n=visibleTabs.length, width=editorGrid.getBoundingClientRect().width-7*(n-1);
  if(width<=0||index>=n-1)return;
  const weights=(initial??paneWeights.get(n)??Array.from({length:n},()=>1/n)).slice();
  const total=weights[index]+weights[index+1], min=Math.min(140/width,total/2);
  const next=Math.max(min,Math.min(total-min,weights[index]+delta/width));
  weights[index]=next;weights[index+1]=total-next;
  paneWeights.set(n,weights);applyPaneWidths();
}
function wireVertical(handle, read, move) {
  let dragState=null;
  handle.addEventListener('pointerdown',e=>{
    dragState={x:e.clientX,initial:read()};handle.setPointerCapture?.(e.pointerId);
  });
  handle.addEventListener('pointermove',e=>{if(dragState)move(e.clientX-dragState.x,dragState.initial);});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(name,()=>{dragState=null;});
  handle.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?24:-24,read());}});
}
function refreshVerticalSplitters() {
  const key=visibleTabs.map(t=>t.id).join(',');
  if(key!==splitKey){
    splitKey=key;
    for(const handle of splitters)handle.remove();
    splitters=[];
    visibleTabs.forEach((tab,i)=>{
      tab.view.pane.style.setProperty('grid-column',String(i*2+1));
      tab.view.pane.style.setProperty('grid-row','1');
      if(i===visibleTabs.length-1)return;
      const handle=document.createElement('div');handle.className='vertical-splitter';
      handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');
      handle.setAttribute('aria-label','Resize upper windows '+(i+1)+' / '+(i+2));
      handle.tabIndex=0;
      handle.style.setProperty('grid-column',String(i*2+2));handle.style.setProperty('grid-row','1');
      const mark=document.createElement('span');handle.append(mark);editorGrid.append(handle);splitters.push(handle);
      wireVertical(handle,()=> (paneWeights.get(visibleTabs.length)??Array.from({length:visibleTabs.length},()=>1/visibleTabs.length)).slice(),(delta,initial)=>resizePair(i,delta,initial));
    });
  }
  applyPaneWidths();
}
function renderHelp(tab) {
  const {search,body,reference,handbook} = tab.view;
  search.hidden = !!tab.handbook;
  reference.setAttribute('aria-pressed',String(!tab.handbook));
  handbook.setAttribute('aria-pressed',String(!!tab.handbook));
  if (tab.handbook) {
    // Only an explicit reader action starts a network request; never FJ@ code.
    body.innerHTML = '<p>Das aktuelle FJ@ Handbook wird separat veröffentlicht. Zum Lesen ist eine Internetverbindung erforderlich.</p><p><a href="https://jamitzky.github.io/fjson/handbook/" target="_blank" rel="noopener noreferrer">Handbook im Browser öffnen</a></p>';
    const open = document.createElement('button');
    open.type='button'; open.textContent='Handbook hier lesen'; open.className='handbook-load';
    open.addEventListener('click',()=>{
      if (body.dataset.loaded === 'true') return;
      const frame=document.createElement('iframe');
      frame.title='FJ@ Handbook'; frame.className='handbook-frame';
      frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
      frame.setAttribute('referrerpolicy','no-referrer');
      frame.src='https://jamitzky.github.io/fjson/handbook/';
      body.dataset.loaded='true'; body.append(frame);
    });
    body.dataset.loaded='false'; body.append(open);
    return;
  }
  const q = search.value.trim().toLowerCase();
  body.innerHTML = Object.entries({...niceDocs,...Object.fromEntries(tensorBindings.map(([name,arity,desc])=>['@'+name+'@wasm',{args:String(arity)+' args',desc,returns:'Tensor / JSON',beispiel:name+'@wasm(...)'}])),'@matmul@linalg':{args:'A, B',desc:studioMatrixDoc.desc,returns:'Matrix',beispiel:'matmul@linalg([[1,2],[3,4]],[[5,6],[7,8]])'},...Object.fromEntries(domAdapter.functions.map(([name,arity,desc])=>['@'+name+'@dom',{args:String(arity)+' args',desc,returns:'JSON',beispiel:name+'@dom(...)'}]))}).sort(([a],[b])=>a.localeCompare(b))
    .filter(([name,d])=>!q || (name+' '+Object.values(d).join(' ')).toLowerCase().includes(q))
    .map(([name,d])=>'<details><summary><code>'+escapeHtml(name)+'</code> '+escapeHtml(d.args)+'</summary><p>'+escapeHtml(d.desc)+'</p><p>Ergebnis: '+escapeHtml(d.returns)+'</p><pre>'+escapeHtml(d.beispiel)+'</pre></details>').join('')
    || '<p>Keine Treffer.</p>';
}

function makeView(tab) {
  const pane = document.createElement('section');
  pane.className = 'editor-pane';
  pane.dataset.tabId = String(tab.id);
  pane.dataset.type = tabType(tab);
  const header = document.createElement('div'); header.className = 'pane-header';
  const title = document.createElement('strong'); title.className = 'editor-title';
  const hint = document.createElement('span'); hint.className = 'editor-hint';
  header.append(title,hint); pane.append(header);
  const view = {pane,title,hint};
  tab.view = view;
  pane.addEventListener('focusin',()=>focusTab(tab));
  pane.addEventListener('pointerdown',()=>focusTab(tab));
  if (tab.kind === 'docs') {
    const controls = document.createElement('div'); controls.className='docs-controls';
    const reference = document.createElement('button'); reference.type='button'; reference.textContent='Doku';
    const handbook = document.createElement('button'); handbook.type='button'; handbook.textContent='Handbook (online)';
    const search = document.createElement('input'); search.type='search'; search.className='docs-search';
    search.placeholder='Funktionen suchen'; search.setAttribute('aria-label','Funktionen suchen');
    const body = document.createElement('article'); body.className='help-body';
    controls.append(reference,handbook,search);pane.append(controls,body);
    Object.assign(view,{search,body,reference,handbook});
    reference.addEventListener('click',()=>{tab.handbook=false;renderHelp(tab);});
    handbook.addEventListener('click',()=>{tab.handbook=true;renderHelp(tab);});
    search.addEventListener('input',()=>renderHelp(tab));
    renderHelp(tab);
  } else {
    const wrap = document.createElement('div'); wrap.className='editor-wrap';
    const highlight = document.createElement('pre'); highlight.className='highlight';highlight.setAttribute('aria-hidden','true');
    const source = document.createElement('textarea'); source.spellcheck=false;
    source.setAttribute('autocapitalize','off');source.setAttribute('autocomplete','off');source.setAttribute('autocorrect','off');
    source.setAttribute('aria-label',tab.label);
    source.value=tab.content;
    wrap.append(highlight,source);pane.append(wrap);
    Object.assign(view,{source,highlight});
    source.addEventListener('input',()=>{
      focusTab(tab);tab.content=source.value;tab.dirty=true;updateCode(tab);renderTabs();
    });
    for(const event of ['scroll','click','keyup']) source.addEventListener(event,()=>updateCode(tab));
    source.addEventListener('keydown',event=>{
      if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){
        event.preventDefault();focusTab(tab);runActive();
      }else if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
        event.preventDefault();focusTab(tab);saveActive();
      }
    });
    updateCode(tab);
  }
  editorGrid.append(pane);
  return view;
}

function refreshView(tab) {
  const view = tab.view ?? makeView(tab);
  view.title.textContent=tab.label;
  view.hint.textContent=tab.binding ? tab.binding+' · JSON' : tabType(tab);
  if(view.source){
    view.source.setAttribute('aria-label',tab.label);
    if(view.source.value!==tab.content) view.source.value=tab.content;
    updateCode(tab);
  }
}

function layoutPanes() {
  const count = Math.min(tabs.length,paneCapacity());
  const wanted = new Set([...new Set([active,...recency,...tabs].filter(t=>t&&tabs.includes(t)))].slice(0,count));
  // Stable visual order: focus changes do not move existing panes.
  visibleTabs = tabs.filter(t=>wanted.has(t));
  editorGrid.style.setProperty('--pane-count',String(Math.max(1,visibleTabs.length)));
  for(const tab of tabs){
    const view=tab.view??makeView(tab);
    view.pane.hidden=!wanted.has(tab);
    view.pane.className=tab===active?'editor-pane active':'editor-pane';
  }
  refreshVerticalSplitters();
  renderTabs();
}

function focusTab(tab) {
  if(!tab||active===tab)return;
  active=tab;
  recency=[tab,...recency.filter(t=>t!==tab)];
  layoutPanes();
  syncToolbar();
}

function activateTab(tab) {
  if(tab) refreshView(tab);
  active=tab;
  if(tab) recency=[tab,...recency.filter(t=>t!==tab)];
  bindingInfo.textContent=dataBindings();
  layoutPanes();
  syncToolbar();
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
    content: kind === 'docs' ? '' : kind === 'data' ? (dataNumber === 1 ? '{\n  "answer": 41,\n  "items": [1, 2, 3]\n}' : '{}') :
      kind === 'shell' ? (language === 'nice' ? '1 + 2' : '["@plus", 1, 2]') :
      language === 'nice' ? 'map(x -> x * x, range(5))' :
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
  recency=recency.filter(t=>t!==tab);
  tab.view?.pane.remove();
  if (tab.binding) interpreter.global.values.delete(tab.binding);
  if (tab === active) activateTab(tabs[Math.min(index, tabs.length - 1)] ?? null);
  else layoutPanes();
  bindingInfo.textContent = dataBindings();
  renderDefinitions();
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
  if(gpuArena?.isHandle(value)){const i=gpuArena.info(value);return '<GPU Tensor '+i.dtype+' '+i.shape.join('×')+'>';}
  if(tensorArena.isHandle(value))return '<Tensor '+tensorArena.dtype(value).toLowerCase()+' '+tensorArena.shape(value).join('×')+'>';
  if(tensorArena.isCache(value)){const info=tensorArena.kvInfo(value);return '<KV cache '+info.length+'/'+info.capacity+' tokens>'; }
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
  const ast=language==='nice'?parseJson(JSON.stringify(translateNice(source))):parseJson(source);
  const info=byId('backend-info'),wat=byId('wasm-code');
  wat.textContent='';
  if(executionBackend==='interpreter'){info.textContent='JavaScript interpreter';return interpreter.eval(ast);}
  info.textContent='Interpreter fallback';
  const r=runWasmExpression(ast,interpreter,wasmOriginal);
  if(r.backend==='wasm'){
    info.textContent='WebAssembly · '+r.compiled.binary.length+' bytes · compile '+r.compileMs.toFixed(3)+' ms · execute '+r.runMs.toFixed(3)+' ms · step upper bound '+r.compiled.maxSteps;
    if(r.compiled.optimizations?.length)info.textContent+=' · '+r.compiled.optimizations.map(o=>o.kind+' ('+o.iterations+' iterations, '+o.arraysEliminated+' arrays eliminated)').join('; ');
    wat.textContent=r.compiled.wat;
  }else if(!info.textContent.startsWith('WebAssembly matrix')&&!info.textContent.startsWith('JavaScript matrix'))info.textContent='Interpreter fallback: '+r.reason;
  return r.value;
}
function renderDefinitions() {
  const list=byId('definitions');
  list.replaceChildren();
  const entries=[...interpreter.global.values].filter(([name,value])=>!builtinBindings.has(name)||builtinBindings.get(name)!==value).sort(([a],[b])=>a.localeCompare(b));
  byId('definitions-count').textContent=String(entries.length);
  if(!entries.length){const empty=document.createElement('p');empty.className='empty-output';empty.textContent='Noch keine globalen Definitionen.';list.append(empty);return;}
  for(const [name,value] of entries){
    const row=document.createElement('div');row.className='definition-row';row.dataset.name=name;
    const key=document.createElement('code');key.textContent=name;
    const preview=document.createElement('span');
    let summary;
    if(value instanceof Closure)summary='('+value.names.join(', ')+') → …';
    else if(value instanceof LogicVar)summary='!'+value.name;
    else if(value instanceof Goal)summary='Goal';
    else if(value&&typeof value==='object')summary=Array.isArray(value)?'Array ['+value.length+']':'Objekt';
    else summary=String(value);
    preview.textContent=summary.length>160?summary.slice(0,157)+'…':summary;
    row.append(key,preview);list.append(row);
  }
}

function runActive() {
  if(generationActive){setStatus('Stop text generation before running code',true);return;}
  const tab = active;
  if (!tab || tab.kind==='docs') return;
  if (tab.kind !== 'data' && !tab.content.trim()) return;
  selectLower('results');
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
    selectLower('results');
    appendOutput(tab, error.name + ': ' + error.message, true);
    setStatus(error.name + ': ' + error.message, true);
  } finally { renderDefinitions(); }
}

function saveActive(tab = active) {
  if (!tab || tab.kind === 'docs') return;
  const filename = tab.filename ??
    (tab.kind === 'data' ? tab.binding.slice(1) + '.json' :
      tabType(tab) + '-' + tab.id + (tab.language === 'nice' ? '.fjn' : '.fjson.json'));
  const url = URL.createObjectURL(new Blob([tab.content], { type: tab.language === 'nice' ? 'text/plain' : 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  tab.filename = filename;
  tab.dirty = false;
  renderTabs();
  setStatus(filename + ' gespeichert');
}

async function openFile() {
  const file = fileInput.files?.[0], mode=pendingFileMode, target=pendingFileTab;
  pendingFileMode=null;pendingFileTab=null;
  if (!file) return;
  let tab=mode==='data'?target:(target??active);
  if (mode!=='data'&&(!tab||tab.kind==='docs'||!tabs.includes(tab))) return;
  try {
    const text = await file.text();
    if (mode==='data') {
      parseJson(text);
      if(!tab||tab.kind!=='data'||!tabs.includes(tab))tab=addTab('data');
    } else {
      if(!tabs.includes(tab))return;
      if (tab.language === 'nice') translateNice(text); else parseJson(text);
    }
    tab.module = null;
    tab.content = text;
    tab.filename = file.name;
    tab.label = file.name;
    tab.dirty = false;
    activateTab(tab);
    setStatus(file.name + ' geladen');
  } catch (error) {
    setStatus(error.name + ': ' + error.message, true);
    appendOutput(tab??{label:'Load data'}, error.name + ': ' + error.message, true);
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
byId('new-docs').addEventListener('click', () => newTab('docs'));
closeMenu(newMenuContent,newMenuButton);
newMenuButton.addEventListener('click', () => toggleMenu(newMenuContent,newMenuButton));
function convertCode(target) {
  try {
    const from = active;
    if (!from || ['data','docs'].includes(from.kind)) return;
    const nice = from.language === 'nice';
    if (target === from.language) { setStatus('Bitte zuerst einen Tab der anderen Sprache auswählen', true); return; }
    const converted = nice ? formatFjson(JSON.stringify(translateNice(from.content)),formatWidth) : formatNice(coreToNice(parseJson(from.content)),formatWidth);
    const tab = addTab(from.kind, false, nice ? 'json' : 'nice');
    tab.content = converted;
    tab.module = from.module;
    tab.dirty = true;
    activateTab(tab);
    setStatus('Übersetzung in neuem Tab geöffnet');
  } catch (error) { setStatus(error.name + ': ' + error.message, true); }
}
function formatActive(language) {
  try {
    const tab=active;
    if(!tab||tab.kind==='docs'||tab.language!==language)return;
    tab.content=language==='nice'?formatNice(tab.content,formatWidth):formatFjson(tab.content,formatWidth);
    tab.dirty=true;activateTab(tab);setStatus('Quelltext formatiert');
  }catch(error){setStatus(error.name+': '+error.message,true);}
}
function action(id,fn){byId(id).addEventListener('click',()=>{closeAllMenus();fn();});}
action('to-nice',()=>convertCode('nice'));
action('to-fjson',()=>convertCode('json'));
action('format-json',()=>formatActive('json'));
action('format-code',()=>formatActive('nice'));
byId('run').addEventListener('click',()=>{closeAllMenus();runActive();});
async function checkWebGPU(){
  const tab={label:'WebGPU diagnostics'},buffers=[];let device=null,scope=false;
  selectLower('results');
  try{
    const gpu=globalThis.navigator?.gpu;
    if(!gpu)throw Error('WebGPU unavailable. Use a current hardware-accelerated browser in a secure context (HTTPS or localhost).');
    const adapter=await gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No WebGPU adapter available; check browser GPU diagnostics and driver.');
    const info=adapter.info,limits=adapter.limits;
    device=await adapter.requestDevice();
    device.pushErrorScope('validation');scope=true;
    const usage=globalThis.GPUBufferUsage,mode=globalThis.GPUMapMode;
    const make=(size,flags)=>{const b=device.createBuffer({size,usage:flags});buffers.push(b);return b;};
    const x=make(12,usage.STORAGE|usage.COPY_DST),w=make(48,usage.STORAGE|usage.COPY_DST);
    const y=make(16,usage.STORAGE|usage.COPY_SRC),read=make(16,usage.COPY_DST|usage.MAP_READ);
    device.queue.writeBuffer(x,0,new Float32Array([1,2,3]));
    device.queue.writeBuffer(w,0,new Float32Array([1,2,3,-1,0,-1,2,0,2,0,0,0]));
    const module=device.createShaderModule({code:
      '@group(0) @binding(0) var<storage,read> x: array<f32>;\n'+
      '@group(0) @binding(1) var<storage,read> w: array<f32>;\n'+
      '@group(0) @binding(2) var<storage,read_write> y: array<f32>;\n'+
      '@compute @workgroup_size(4) fn main(@builtin(global_invocation_id) id: vec3<u32>) {\n'+
      '  let j = id.x; if (j >= 4u) { return; }\n'+
      '  var sum = 0.0; for (var k = 0u; k < 3u; k = k + 1u) { sum = sum + w[j*3u+k]*x[k]; }\n'+
      '  y[j] = sum;\n}'
    });
    const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
    const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[x,w,y].map((buffer,binding)=>({binding,resource:{buffer}}))});
    const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
    pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(1);pass.end();
    encoder.copyBufferToBuffer(y,0,read,0,16);device.queue.submit([encoder.finish()]);
    const validation=await device.popErrorScope();scope=false;if(validation)throw Error(validation.message);
    await read.mapAsync(mode.READ);
    const actual=Array.from(new Float32Array(read.getMappedRange()));read.unmap();
    const expected=[14,-4,8,0];
    if(!actual.every((v,i)=>v===expected[i]))throw Error('WebGPU matrix-vector smoke test mismatch: '+actual.join(','));
    const report={computeTest:'passed',adapter:{vendor:info?.vendor??'',architecture:info?.architecture??'',device:info?.device??'',description:info?.description??'',isFallbackAdapter:info?.isFallbackAdapter??adapter.isFallbackAdapter??null},features:{shaderF16:adapter.features.has('shader-f16'),timestampQuery:adapter.features.has('timestamp-query')},limits:{maxBufferSize:limits.maxBufferSize,maxStorageBufferBindingSize:limits.maxStorageBufferBindingSize,maxComputeInvocationsPerWorkgroup:limits.maxComputeInvocationsPerWorkgroup,maxComputeWorkgroupStorageSize:limits.maxComputeWorkgroupStorageSize,maxStorageBuffersPerShaderStage:limits.maxStorageBuffersPerShaderStage},result:actual,expected};
    selectLower('results');appendOutput(tab,JSON.stringify(report,null,2),false);setStatus('WebGPU compute test passed');
  }catch(error){selectLower('results');appendOutput(tab,error.name+': '+error.message,true);setStatus(error.message,true);}
  finally{if(scope&&device)try{await device.popErrorScope();}catch{}for(const b of buffers)b.destroy();device?.destroy();}
}
action('webgpu-check',()=>checkWebGPU());
async function initializeGpu(){
  const version=++gpuVersion;let device=null;
  try{
    if(!globalThis.navigator?.gpu)throw Error('WebGPU unavailable; use HTTPS or localhost');
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter)throw Error('No WebGPU adapter available');
    device=await adapter.requestDevice();
    if(version!==gpuVersion){device.destroy();return;}
    const candidate=createGpuTensorArena(device,{charge:n=>{if(interpreter.steps+n>interpreter.maxSteps){interpreter.steps=interpreter.maxSteps;interpreter.tick(0);}interpreter.steps+=n;}});
    gpuArena?.close();gpuArena=candidate;device=null;setStatus('WebGPU arena initialized');
  }catch(error){device?.destroy();if(version===gpuVersion)setStatus(error.message,true);}
}
async function readGpu(){
  if(active?.kind!=='data'){setStatus('Select JSON-data tab with {"binding":"result"}',true);return;}
  const tab=active,version=gpuVersion,arena=gpuArena;
  try{
    const req=parseJson(tab.content);
    if(typeof req?.binding!=='string'||! /^[A-Za-z_][A-Za-z0-9_]*$/.test(req.binding))throw TypeError('GPU readback requires a global binding name');
    const h=interpreter.global.resolve('@'+req.binding);
    const result=await requireGpu().read(h);
    if(version!==gpuVersion||arena!==gpuArena)return;
    selectLower('results');appendOutput(tab,JSON.stringify(result,null,2),false);setStatus('GPU readback complete');
  }catch(error){if(version===gpuVersion)setStatus(error.message,true);}
}
action('gpu-init',()=>initializeGpu());
action('gpu-read',()=>readGpu());
action('gpu-close',()=>{closeGpu();setStatus('WebGPU arena closed');});

action('run-llm-step',()=>{if(preparingWeights){setStatus('Finish weight preparation first',true);return;}llmRunBudget=1500000000;try{runActive();}finally{llmRunBudget=null;}});
async function generateText(){
  if(generationActive||preparingWeights){setStatus('Another model operation is active',true);return;}
  if(active?.kind!=='data'){setStatus('Select a JSON-data generation request',true);return;}
  const tab=active,version=++generationVersion,session=interpreter;
  const current=()=>version===generationVersion&&interpreter===session;
  generationActive=true;
  const started=performance.now();
  try{
    const req=parseJson(tab.content);
    if(!req||typeof req.prompt!=='string'||!Number.isSafeInteger(req.maxNewTokens)||req.maxNewTokens<1||req.maxNewTokens>32)throw TypeError('request requires prompt and maxNewTokens (1..32)');
    const eos=req.eosTokenId??0;
    if(!Number.isSafeInteger(eos)||eos<0||eos>=100000)throw TypeError('invalid EOS ID');
    const tokenizer=requireTokenizer();session.steps=0;
    const ids=tokenizer.encode(req.prompt);
    if(!ids.length||ids.length>128)throw RangeError('generation prompt must contain 1..128 tokens');
    session.eval(translateNice('apply(decoder["clear"],[null])'));
    const result=await generateTokenSequence(ids,req.maxNewTokens,eos,{
      next:id=>{llmRunBudget=1500000000;try{return session.eval(translateNice('apply(decoder["next"],['+id+'])'));}finally{llmRunBudget=null;}},
      isCurrent:current,
      onProgress:p=>setStatus(p.phase==='prefill'?'Prefill '+p.consumed+'/'+p.total:'Generated '+p.generated.length+'/'+p.total+' tokens'),
      yieldControl:()=>new Promise(resolve=>setTimeout(resolve,0))
    });
    if(interpreter!==session)return;
    session.steps=0;
    selectLower('results');
    appendOutput(tab,JSON.stringify({text:tokenizer.decode(result.generated,true),tokens:result.generated,reason:result.reason,elapsedMs:performance.now()-started},null,2),false);
    setStatus('Generation '+result.reason+' · '+result.generated.length+' tokens');
  }catch(error){if(interpreter===session){selectLower('results');appendOutput(tab,error.name+': '+error.message,true);setStatus(error.message+' · reset session on decoder error',true);}}
  finally{generationActive=false;llmRunBudget=null;renderDefinitions();}
}
action('generate-text',()=>generateText());
action('stop-generation',()=>{generationVersion++;setStatus('Stopping generation between tokens');});
function chooseFile(mode){
  pendingFileMode=mode;pendingFileTab=mode==='data'?(active?.kind==='data'?active:null):active;
  fileInput.click();
}
action('open',()=>chooseFile('active'));
action('save',()=>saveActive());
action('open-data',()=>chooseFile('data'));
function chooseWeights(mode){weightFileMode=mode;byId('weights-input').click();}
action('open-weights',()=>chooseWeights('eager'));
action('open-stream-weights',()=>chooseWeights('stream'));
action('open-tokenizer',()=>byId('tokenizer-input').click());
action('close-tokenizer',()=>{tokenizerVersion++;localTokenizer=null;setStatus('Tokenizer closed');});
byId('tokenizer-input').addEventListener('change',async()=>{
  const input=byId('tokenizer-input'),file=input.files?.[0];input.value='';if(!file)return;
  const version=++tokenizerVersion;
  try{
    if(file.size>4*1024*1024)throw RangeError('tokenizer file limit 4 MiB');
    const doc=parseJson(await file.text());
    if(version!==tokenizerVersion)return;
    const candidate=createByteBPE(doc,{charge:n=>{if(interpreter.steps+n>interpreter.maxSteps){interpreter.steps=interpreter.maxSteps;interpreter.tick(0);}interpreter.steps+=n;}});
    localTokenizer=candidate;setStatus(file.name+' loaded · '+candidate.info().vocabSize+' tokens');
  }catch(error){if(version===tokenizerVersion)setStatus(error.name+': '+error.message,true);}
});
action('close-weights',()=>{weightLoadVersion++;loadedWeights=null;streamedWeights=null;discardPrepared();setStatus('Model weights closed');});
action('discard-weights',()=>{weightLoadVersion++;discardPrepared();setStatus('Prepared weights discarded');});
byId('weights-input').addEventListener('change',async()=>{
  const input=byId('weights-input'),file=input.files?.[0],mode=weightFileMode;
  input.value='';if(!file)return;
  const version=++weightLoadVersion;
  try{
    if(mode==='eager'&&file.size>128*1024*1024)throw RangeError('local eager safetensors file exceeds 128 MiB');
    const archive=mode==='stream'?await openSafeTensorBlob(file,parseJson):openSafeTensors(await file.arrayBuffer(),parseJson);
    if(version!==weightLoadVersion)return;
    discardPrepared();loadedWeights=mode==='eager'?archive:null;streamedWeights=mode==='stream'?archive:null;
    setStatus(file.name+' opened · '+archive.info().tensors.length+' tensors · '+mode);
  }catch(error){if(version===weightLoadVersion)setStatus(error.name+': '+error.message,true);}
});
action('prepare-weights',async()=>{
  if(preparingWeights||generationActive){setStatus('Another model operation is active',true);return;}
  if(!streamedWeights||active?.kind!=='data'){setStatus('Open streamed weights and select a JSON-data manifest tab',true);return;}
  const version=++weightLoadVersion,source=streamedWeights;let remaining=1500000000;
  preparingWeights=true;
  try{
    const manifest=parseJson(active.content);
    const next=await stageSafeTensorWeights(source,manifest,tensorArena,{
      isCurrent:()=>version===weightLoadVersion&&source===streamedWeights,
      importOne:fn=>{weightImportBudget=remaining;try{return fn();}finally{remaining=weightImportBudget;weightImportBudget=null;}},
      onProgress:(i,n,name)=>setStatus('Preparing weights '+i+'/'+n+' · '+name)
    });
    if(version!==weightLoadVersion){for(const h of next.values())if(tensorArena.isHandle(h))tensorArena.release(h);return;}
    discardPrepared();preparedWeights=next;setStatus(next.size+' weights prepared · takeweight@wasm(name)');
  }catch(error){if(version===weightLoadVersion)setStatus(error.name+': '+error.message,true);}
  finally{preparingWeights=false;}
});
action('save-data',()=>saveActive(active?.kind==='data'?active:[...recency].find(t=>t.kind==='data'&&tabs.includes(t))??tabs.find(t=>t.kind==='data')));
byId('clear-output').addEventListener('click',clearOutput);
fileInput.addEventListener('change',openFile);
byId('execution-backend').addEventListener('change',()=>{executionBackend=byId('execution-backend').value==='auto'?'auto':'interpreter';setStatus('Backend: '+executionBackend);});
action('reset',()=>{
  closeGpu();generationVersion++;tokenizerVersion++;localTokenizer=null;weightLoadVersion++;loadedWeights=null;streamedWeights=null;discardPrepared();tensorArena.reset();domAdapter.clear();previewTab.domTree={tag:'div',attrs:{},children:[]};if(previewTab.view)paintDomPreview(previewTab.view.previewRoot,previewTab.domTree,event=>domAdapter.dispatch(previewTab,event));selectLower('results');interpreter=new Interpreter();wasmOriginal=new Map(interpreter.global.values);installDomBindings();byId('backend-info').textContent='New session';byId('wasm-code').textContent='';
  renderDefinitions();moduleLoader=new ModuleLoader(interpreter,{j:jModuleSource});clearOutput();setStatus('Neue Interpreter-Sitzung');
});
function setLayout(value){
  requestedLayout=value;
  for(const id of ['auto',...Array.from({length:12},(_,i)=>String(i+1))])
    byId('layout-'+id).setAttribute('aria-pressed',String(id===value));
  layoutPanes();
}
for(const id of ['auto',...Array.from({length:12},(_,i)=>String(i+1))])action('layout-'+id,()=>setLayout(id));
function setTheme(theme){
  document.documentElement?.setAttribute('data-theme',theme);
  byId('theme-dark').setAttribute('aria-pressed',String(theme==='dark'));
  byId('theme-light').setAttribute('aria-pressed',String(theme==='light'));
  try{localStorage.setItem('fjson-theme',theme);}catch{}
}
action('theme-dark',()=>setTheme('dark'));action('theme-light',()=>setTheme('light'));
action('settings-open',()=>{byId('settings-panel').hidden=false;});
byId('settings-close').addEventListener('click',()=>{byId('settings-panel').hidden=true;});
byId('font-size').addEventListener('change',()=>{
  const size=Math.max(11,Math.min(24,Number(byId('font-size').value)||15));
  byId('font-size').value=String(size);document.documentElement?.style.setProperty('--editor-font',size+'px');
});
byId('format-width').addEventListener('change',()=>{
  formatWidth=Math.max(40,Math.min(160,Number(byId('format-width').value)||88));
  byId('format-width').value=String(formatWidth);
});
byId('reset-widths').addEventListener('click',()=>{
  paneWeights.clear();applyPaneWidths();
});
let initialTheme='dark';try{if(localStorage.getItem('fjson-theme')==='light')initialTheme='light';}catch{}
setTheme(initialTheme);
byId('settings-panel').hidden=true;
function closeMenu(content, button) {
  content.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function closeAllMenus(){
  for(const [content,button] of [...rootMenus,...helpMenus])closeMenu(content,button);
}
function toggleMenu(content,button){
  const opening=content.hidden;
  if(helpMenus.some(([c])=>c===content)){
    for(const [c,b] of helpMenus)closeMenu(c,b);
    const parent=content===byId('layout-menu-content')?'misc':'help';
    byId(parent+'-menu-content').hidden=false;
    byId(parent+'-menu-button').setAttribute('aria-expanded','true');
  }else{
    closeAllMenus();
    if(opening){
      const rect=button.getBoundingClientRect();
      content.style.setProperty('--menu-x',Math.max(8,Math.min(rect.left??8,(typeof innerWidth==='number'?innerWidth:1000)-220))+'px');
    }
  }
  content.hidden=!opening;button.setAttribute('aria-expanded',String(opening));
}
for(const [content,button] of rootMenus){
  closeMenu(content,button);
  if(button!==newMenuButton)button.addEventListener('click',()=>toggleMenu(content,button));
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
  shell.view.source.focus?.();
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
      button.addEventListener('click', () => {closeAllMenus();onChoose(item);});
      section.append(button);
    }
    content.append(section);
  }
}

const niceLessonGroups = niceExamples.map(group => ({title:'fjnice · '+group.title,
  lessons:group.items.map((item,i)=>({title:item.name,id:'nice_'+group.title+'_'+i,niceSource:item.code,niceData:item.data}))}));
fillMenu(codeMenuContent, [...showcaseGroups,...niceLessonGroups], 'lessons', loadLesson);
function showHelp(handbook = false) {
  const tab=active?.kind==='docs'?active:tabs.find(t=>t.kind==='docs')??addTab('docs');
  tab.handbook=handbook;
  activateTab(tab);
  renderHelp(tab);
}
action('docs-open',()=>showHelp(false));
action('handbook-open',()=>showHelp(true));
function closeAbout(restoreFocus=true){
  if(byId('about-panel').hidden)return;
  byId('about-panel').hidden=true;
  byId('about-open').setAttribute('aria-expanded','false');
  if(restoreFocus)byId('help-menu-button').focus?.();
}
action('about-open',()=>{
  byId('about-panel').hidden=false;
  byId('about-open').setAttribute('aria-expanded','true');
  byId('about-close').focus?.();
});
byId('about-close').addEventListener('click',()=>closeAbout());
fillMenu(shellMenuContent, shellGroups, 'snippets', loadSnippet);
fillMenu(tutorialMenuContent, tutorialGroups, 'steps', showTutorial);
byId('layout-menu-button').addEventListener('click',()=>toggleMenu(byId('layout-menu-content'),byId('layout-menu-button')));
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
document.addEventListener?.('click',event=>{
  if(!event.target.closest?.('.showcase-menu'))closeAllMenus();
});
document.addEventListener?.('keydown',event=>{
  if(event.key==='Escape'){closeAllMenus();tutorialPanel.hidden=true;byId('settings-panel').hidden=true;closeAbout();}
});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>layoutPanes()).observe(editorGrid);
else if(typeof window!=='undefined')window.addEventListener('resize',layoutPanes);

setLayout('auto');
addTab('code', true);
addTab('data', true);
addTab('shell', true);
activateTab(tabs[0]);
renderDefinitions();
setStatus('Bereit');
