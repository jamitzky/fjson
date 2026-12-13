import { Closure, Goal, Interpreter, LogicVar, parseJson } from '../js/fjson.mjs';
import { fredData, refsData, showcaseGroups, shellGroups, lessonSource } from './showcase.mjs';
import { tutorialGroups, tutorialSteps } from './tutorial.mjs';
import { ModuleLoader } from '../js/modules.mjs';
import { jModuleSource } from './j-library.mjs';
import { studioDialectProfiles, studioDialectSources, studioAlgebraRegistry } from './dialect-library.mjs';
import { referenceCatalog } from './reference-catalog.mjs';
import { inspectAlgebra } from '../dialects/inspector.mjs';
import { translateNice, coreToNice, formatNice, formatFjson } from '../studio/fjnice.mjs';
import { niceExamples, niceHandbook, niceDocs, studioDoku } from '../studio/help.mjs';
import { handbookApps } from './handbook-apps.mjs';

import { createDomAdapter, paintDomPreview } from './dom.mjs';

import { runWasmExpression, compileWasm, instantiateWasm } from '../compiler/wasm/compiler.mjs';
import { createJArrayExecutor } from '../compiler/wasm/j-auto.mjs';
import { compileHeatStencil2d } from '../compiler/wasm/stencil.mjs';
import { tensorFromNested } from '../compiler/array/tensor-ir.mjs';
import { compileGpuHeatStencil2d, runGpuHeatStencil2d } from '../compiler/wasm/stencil-gpu.mjs';
import { compileMatrixMultiply, matrixShape, matrixReference } from '../compiler/wasm/matrix.mjs';
import { createTensorArena, openSafeTensors, openSafeTensorBlob, stageSafeTensorWeights, createByteBPE, smol135Plan, generateTokenSequence, createGpuTensorArena, makeGpuDecoder, verifyGpuTransformer, sampleLogits, inspectLogits, makeLayerObservation, smolConversation } from '../compiler/wasm/tensor.mjs';

const byId = id => document.querySelector('#' + id);
const tabStrip = byId('tabs');
const editorGrid = byId('editor-grid');
const newMenu = byId('new-menu');
const newMenuButton = byId('new-menu-button');
const newMenuContent = byId('new-menu-content');
const rootMenus = ['file','new','format','apps','misc','help'].map(id=>[byId(id+'-menu-content'),byId(id+'-menu-button')]);
const helpMenus = ['examples','code','shell','tutorial','compute'].map(id=>[byId(id+'-menu-content'),byId(id+'-menu-button')]);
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
let wasmOriginal = new Map(interpreter.global.values), executionBackend='auto';
let moduleLoader = new ModuleLoader(interpreter, { j: jModuleSource, ...studioDialectSources });
let jHeatOriginal = null, jStencilOriginal = null;
let jArrayExecutor = createJArrayExecutor({minCells:64,cacheSize:8});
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
let lowerSelection='results',draggedLowerTab=null;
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
  button.addEventListener('keydown',e=>{const names=[...byId('lower-tabs').querySelectorAll('[role="tab"]')].map(x=>x.id.replace('lower-',''));const i=names.indexOf(name);let next;if(e.key==='ArrowRight')next=names[(i+1)%names.length];else if(e.key==='ArrowLeft')next=names[(i+names.length-1)%names.length];else if(e.key==='Home')next=names[0];else if(e.key==='End')next=names.at(-1);else return;e.preventDefault();selectLower(next);byId('lower-'+next).focus?.();});
  button.draggable=true;
  button.addEventListener('dragstart',e=>{draggedLowerTab=name;e.dataTransfer?.setData('text/plain',name);if(e.dataTransfer)e.dataTransfer.effectAllowed='move';button.classList.add('dragging');});
  button.addEventListener('dragend',()=>{draggedLowerTab=null;button.classList.remove('dragging');});
  button.addEventListener('dragover',e=>{if(draggedLowerTab&&draggedLowerTab!==name)e.preventDefault();});
  button.addEventListener('drop',e=>{e.preventDefault();const from=byId('lower-'+(draggedLowerTab??e.dataTransfer?.getData('text/plain'))),to=button;if(!from||from===to)return;const rect=to.getBoundingClientRect(),strip=byId('lower-tabs');strip.insertBefore(from,e.clientX<rect.left+rect.width/2?to:to.nextSibling);strip.dispatchEvent(new CustomEvent('tabsreordered'));});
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
     byId('backend-info').textContent='WebAssembly matrix multiply Â· '+m+'Ã—'+k+'Ã—'+n+' Â· '+c.binary.length+' bytes Â· compile '+compileMs.toFixed(3)+' ms Â· execute '+(performance.now()-start).toFixed(3)+' ms';
     return value;
   }catch(e){if(!(e instanceof WebAssembly.CompileError||e instanceof WebAssembly.LinkError||e instanceof WebAssembly.RuntimeError))throw e;}
 }
 byId('backend-info').textContent='JavaScript matrix reference';
 return matrixReference(a,b);
}
let gpuArena=null,gpuVersion=0,jStencilGpuDevice=null,jStencilGpuRunning=false;
function requireGpu(){if(!gpuArena)throw Error('Initialize WebGPU arena first');return gpuArena;}
function closeGpu(){gpuVersion++;gpuArena?.close();gpuArena=null;jStencilGpuDevice?.destroy();jStencilGpuDevice=null;}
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
 ['gpuembedding',2,'Lookup one token in GPU-resident FP32/BF16 embedding table',(h,id)=>requireGpu().embedding(h,id)],
 ['gputiedlogits',2,'Project one token through the shared GPU embedding table',(h,w)=>requireGpu().tiedLogits(h,w)],
 ['gpurmsnorm',2,'GPU stable row-wise RMS normalization',(h,eps)=>requireGpu().rmsNorm(h,eps)],
 ['gpuswiglu',2,'GPU fused SiLU(gate) times up',(g,u)=>requireGpu().swiGLU(g,u)],
 ['gpuadd',2,'GPU residual addition with optional row broadcast',(a,b)=>requireGpu().add(a,b)],
 ['gpumul',2,'GPU elementwise multiplication with optional row broadcast',(a,b)=>requireGpu().mul(a,b)],
 ['gpurope',4,'GPU split-half RoPE on token-major projected heads',(h,heads,offset,theta)=>requireGpu().rope(h,heads,offset,theta)],
 ['gpukvcreate',3,'Allocate persistent token-major GPU KV cache',(heads,capacity,dim)=>requireGpu().kvCreate(heads,capacity,dim)],
 ['gpukvappend',3,'Append projected keys and values in GPU memory',(h,k,v)=>requireGpu().kvAppend(h,k,v)],
 ['gpukvattention',3,'Single-token causal grouped-query GPU attention',(q,h,heads)=>requireGpu().kvAttention(q,h,heads)],
 ['gpukvinfo',1,'GPU KV cache metadata',h=>requireGpu().kvInfo(h)],
 ['gpukvclear',1,'Reset GPU KV cache length',h=>requireGpu().kvClear(h)],
 ['gpukvfree',1,'Release GPU KV cache buffers',h=>requireGpu().kvFree(h)],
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

const niceCompletions = new Map(Object.entries({
  alpha:"Î±", beta:"Î²", gamma:"Î³", delta:"Î´", phi:"Ï†", psi:"Ïˆ", omega:"Ï‰",
  wedge:"âˆ§", vee:"âˆ¨", equiv:"â‰¡", neq:"â‰ ", in:"âˆˆ", otimes:"âŠ—", oplus:"âŠ•",
  times:"Ã—", div:"Ã·", sum:"âˆ‘", sqrt:"âˆš", partial:"âˆ‚", nabla:"âˆ‡", star:"â‹†", infty:"âˆž"
}));

const niceTokenPattern = /"(?:\\.|[^"\\])*"|\.[+*/-]\.|\.[\p{L}_][\p{L}\p{M}\p{Nd}_@]*\.|:=|->|===|!==|==|!=|<=|>=|[+*/^<>-]|![A-Z]\w*|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[\p{L}_][\p{L}\p{M}\p{Nd}_@]*|[\p{Sm}\p{So}]|[{}:\[\](),|]/gu;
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
    else if (nice && /^![A-Z]/.test(token)) kind = 'logic';
    else if (nice && /^[\p{L}_.]/u.test(token)) kind = 'name';
    result += '<span class="tok-' + kind + '">' + escapeHtml(token) + '</span>';
    end = match.index + token.length;
  }
  return result + escapeHtml(value.slice(end)) + '\n';
}

function updateLineCount(source) {
  const lines = source.value.split(/\r\n|\n|\r/).length;
  const currentLine = source.value.slice(0, source.selectionStart ?? 0)
    .split(/\r\n|\n|\r/).length;
  lineCount.textContent = 'Zeile ' + currentLine + ' Â· ' + lines +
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
    slot.draggable=true;
    slot.addEventListener('dragstart',e=>{slot.classList.add('dragging');e.dataTransfer?.setData('text/plain',String(tab.id));if(e.dataTransfer)e.dataTransfer.effectAllowed='move';});
    slot.addEventListener('dragend',()=>slot.classList.remove('dragging'));
    slot.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('text/plain'))e.preventDefault();});
    slot.addEventListener('drop',e=>{e.preventDefault();const id=Number(e.dataTransfer?.getData('text/plain'));const from=tabs.findIndex(t=>t.id===id),to=tabs.indexOf(tab);if(from<0||to<0||from===to)return;const rect=slot.getBoundingClientRect();let insert=to+(e.clientX>rect.left+rect.width/2?1:0);const [moved]=tabs.splice(from,1);if(from<insert)insert--;tabs.splice(insert,0,moved);layoutPanes();});
    const select = document.createElement('button');
    select.className = 'tab-select';
    select.type = 'button';
    select.setAttribute('role', 'tab');
    select.setAttribute('aria-selected', String(tab === active));
    select.setAttribute('aria-label', tab.label);
    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.textContent = tab.kind === 'data' ? '{}' : tab.kind === 'shell' ? 'â€º_' : tab.kind === 'docs' ? '?' : 'â—‡';
    select.append(icon);
    const label = document.createElement('span');
    label.textContent = tab.label;
    select.append(label);
    if (tab.dirty) {
      const mark = document.createElement('span');
      mark.className = 'dirty-mark';
      mark.textContent = 'â—';
      select.append(mark);
    }
    select.addEventListener('click', () => activateTab(tab));
    slot.append(select);
    const close = document.createElement('button');
    close.className = 'tab-close';
    close.type = 'button';
    close.textContent = 'Ã—';
    close.setAttribute('aria-label', tab.label + ' schlieÃŸen');
    close.addEventListener('click', () => closeTab(tab));
    slot.append(close);
    tabStrip.append(slot);
  }
}

function tabType(tab) {
  if(tab.fileType)return tab.fileType;
  return tab.kind === 'app' ? 'App' : tab.kind === 'agent' ? 'Agent' : tab.kind === 'llm' ? 'LLM' : tab.kind === 'docs' ? 'Reference' : tab.kind === 'data' ? 'json-data' :
    (tab.language === 'nice' ? 'fjnice' : 'fjson');
}

function paneCapacity() {
  const width = editorGrid.getBoundingClientRect().width || 390;
  const max = Math.max(1,Math.floor(width/220));
  return requestedLayout==='auto'?Math.max(1,Math.floor(width/420)):Math.min(max,Number(requestedLayout));
}

function syncToolbar() {
  const executable = !!active && !['docs','llm','agent','app'].includes(active.kind);
  for (const id of ['run','save','open']) byId(id).disabled = !executable;
  byId('format-json').disabled = !executable || active.language === 'nice';
  byId('format-code').disabled = !executable || active.language !== 'nice';
  byId('to-nice').disabled = !executable || active.kind === 'data' || active.language === 'nice';
  byId('to-fjson').disabled = !executable || active.kind === 'data' || active.language !== 'nice';
  byId('save-data').disabled = !tabs.some(t=>t.kind==='data');
  if (active?.view?.source) updateLineCount(active.view.source);
  else lineCount.textContent = active?.kind==='llm'?'LLM':active ? 'Reference' : 'Kein Tab';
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
  const {search,body,reference,handbook,refFilter} = tab.view;
  search.hidden=refFilter.hidden=!!tab.handbook;
  reference.setAttribute('aria-pressed',String(!tab.handbook));
  handbook.setAttribute('aria-pressed',String(!!tab.handbook));
  if(tab.handbook){
    body.innerHTML='<p>Das aktuelle FJ@ Handbook wird separat verÃ¶ffentlicht. Zum Lesen ist eine Internetverbindung erforderlich.</p><p><a href="'+referenceCatalog.handbook+'" target="_blank" rel="noopener noreferrer">Handbook im Browser Ã¶ffnen</a></p>';
    const open=document.createElement('button');open.type='button';open.textContent='Handbook hier lesen';open.className='handbook-load';
    open.addEventListener('click',()=>{if(body.dataset.loaded==='true')return;
      const frame=document.createElement('iframe');frame.title='FJ@ Handbook';frame.className='handbook-frame';
      frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');frame.setAttribute('referrerpolicy','no-referrer');
      frame.src=referenceCatalog.handbook;body.dataset.loaded='true';body.append(frame);
    });body.dataset.loaded='false';body.append(open);return;
  }
  const q=search.value.trim().toLowerCase(),mode=refFilter.value||'all',grouped=new Map();
  const native=[
    {id:'FJSON/J â†’ WASM SIMD',library:'FJSON/J execution backends',kind:'backend',signature:'Auto (WASM SIMD)',example:'heatStep2d@j(grid, width, height, alpha, mode, fill)',verified:true,desc:'Studio execution backend for eligible literal FJSON/J heatStep2d@j calls. Auto selects the FP64 WASM SIMD kernel when WebAssembly is available and the expression is supported; otherwise it preserves interpreter execution. No @import is required.',href:'#part-11'},
    {id:'FJSON/J â†’ WebGPU',library:'FJSON/J execution backends',kind:'backend',signature:'WebGPU stencil â†’ WASM fallback',example:'Settings â†’ Execution backend â†’ WebGPU stencil â†’ WASM fallback',verified:true,desc:'Explicit opt-in backend for eligible literal FJSON/J heatStep2d@j calls. It requests a WebGPU adapter on first use and runs an FP32 stencil. If WebGPU is unavailable or fails, Studio falls back to WASM or the interpreter. This backend is not loaded or initialized automatically.',href:'#part-11'},
    ...tensorBindings.map(([name,arity,desc])=>({id:'@'+name+'@wasm',library:'WASM / Tensor',kind:'host',signature:name+'@wasm('+Array.from({length:arity},(_,i)=>'arg'+(i+1)).join(', ')+')',example:name+'@wasm(...)',verified:false,desc,href:'#studio-'+name+'@wasm'})),
    ...domAdapter.functions.map(([name,arity,desc])=>({id:'@'+name+'@dom',library:'DOM / Web',kind:'host',signature:name+'@dom('+Array.from({length:arity},(_,i)=>'arg'+(i+1)).join(', ')+')',example:name+'@dom(...)',verified:false,desc,href:'#appendix-H'})),
    {id:'@matmul@linalg',library:'Linear algebra / Studio',kind:'host',signature:'matmul@linalg(A, B)',example:'matmul@linalg([[1,2],[3,4]],[[5,6],[7,8]])',verified:true,desc:studioMatrixDoc.desc,href:'#chapter-109'}
  ];
  const add=(category,markup)=>{if(!grouped.has(category))grouped.set(category,[]);grouped.get(category).push(markup);};
  const link=href=>'<a href="'+escapeHtml(referenceCatalog.handbook+href)+'" target="_blank" rel="noopener noreferrer">Handbook â†—</a>';
  if(mode==='all'||mode==='functions')for(const e of [...referenceCatalog.entries,...native]){
    if(q&&!(e.id+' '+e.library+' '+e.desc+' '+e.signature+' '+e.example).toLowerCase().includes(q))continue;
    add(e.library,'<details class="reference-entry"><summary><code>'+escapeHtml(e.id)+'</code> <small>'+escapeHtml(e.kind)+'</small></summary><p>'+escapeHtml(e.desc)+'</p><pre>'+escapeHtml(e.example)+'</pre><p class="reference-hint">'+(e.kind==='backend'?'Studio-AusfÃ¼hrungsbackend':e.verified?'Kurzbeispiel':'Aufrufschema â€“ Argumente anpassen / Modul ggf. importieren')+'</p><p>'+link(e.href)+'</p></details>');
  }
  if(mode==='all'||mode==='operators'){
    for(const e of referenceCatalog.operators){
      if(q&&!(e.symbol+' '+e.fn+' '+e.library+' '+e.example).toLowerCase().includes(q))continue;
      add(e.library,'<details class="reference-entry"><summary><code>'+escapeHtml(e.symbol)+'</code> â†’ '+escapeHtml(e.fn)+'</summary><p>PrÃ¤zedenz: '+e.precedence+(e.note?' Â· '+escapeHtml(e.note):'')+'</p><pre>'+escapeHtml(e.example)+'</pre><p>'+link(e.href)+'</p></details>');
    }
    for(const e of referenceCatalog.syntax){
      if(q&&!(e.symbol+' '+e.desc+' '+e.example).toLowerCase().includes(q))continue;
      add(e.library,'<details class="reference-entry"><summary><code>'+escapeHtml(e.symbol)+'</code> '+escapeHtml(e.desc)+'</summary><pre>'+escapeHtml(e.example)+'</pre><p>'+link(e.href)+'</p></details>');
    }
  }
  const sections=[...grouped].sort(([x],[y])=>x.localeCompare(y)).map(([category,items])=>'<details class="reference-library" open><summary>'+escapeHtml(category)+' <small>('+items.length+')</small></summary>'+items.join('')+'</details>');
  body.innerHTML='<h3>Function &amp; Operator Reference</h3><p>Bibliotheken, Funktionen, FJ@nice-Syntax und Unicode-Infixe. Jeder Eintrag fÃ¼hrt zu einem passenden Handbook-Kapitel oder Anhang.</p><p>'+grouped.size+' Kategorien Â· '+[...grouped.values()].reduce((s,x)=>s+x.length,0)+' EintrÃ¤ge</p>'+(sections.join('')||'<p>Keine Treffer.</p>');
}

// Canonical decoder source, checked against compiler/wasm/llama-decoder.fjnice by test-pages.
const llmDecoderSource="makeDecoder := (weights,cfg,capacity) -> let({\n    layers := cfg[\"num_hidden_layers\"],\n    qheads := cfg[\"num_attention_heads\"],\n    kvheads := cfg[\"num_key_value_heads\"],\n    dim := cfg[\"hidden_size\"] / qheads,\n    eps := cfg[\"rms_norm_eps\"],\n    theta := cfg[\"rope_theta\"],\n    indices := range(layers),\n    emb := weights[0],\n    gamma := weights[1+9*layers],\n    layer := i -> let({p:=1+9*i},{\n        \"g1\":weights[p], \"g2\":weights[p+1],\n        \"wq\":weights[p+2], \"wk\":weights[p+3],\n        \"wv\":weights[p+4], \"wo\":weights[p+5],\n        \"wg\":weights[p+6], \"wu\":weights[p+7], \"wd\":weights[p+8]\n    }),\n    ws := map(layer,indices),\n    caches := map(i -> kvcreate32@wasm([kvheads,capacity,dim],dim),indices),\n    block := (x,w,c,pos) -> let({\n        n := rmsnorm@wasm(x,eps),\n        z := mul@wasm(n,w[\"g1\"]),\n        f0 := free@wasm(n),\n        qp := mixedmatmul@wasm(z,w[\"wq\"]),\n        kp := mixedmatmul@wasm(z,w[\"wk\"]),\n        vp := mixedmatmul@wasm(z,w[\"wv\"]),\n        f1 := free@wasm(z),\n        q := splitheads@wasm(qp,qheads),\n        k := splitheads@wasm(kp,kvheads),\n        v := splitheads@wasm(vp,kvheads),\n        f2 := free@wasm(qp), f3 := free@wasm(kp), f4 := free@wasm(vp),\n        qr := rope@wasm(q,pos,theta),\n        kr := rope@wasm(k,pos,theta),\n        f5 := free@wasm(q), f6 := free@wasm(k),\n        appended := kvappend@wasm(c,kr,v),\n        a := kvattention@wasm(qr,c),\n        f7 := free@wasm(qr), f8 := free@wasm(kr), f9 := free@wasm(v),\n        m := mergeheads@wasm(a),\n        f10 := free@wasm(a),\n        p := mixedmatmul@wasm(m,w[\"wo\"]),\n        f11 := free@wasm(m),\n        r := add@wasm(x,p),\n        f12 := free@wasm(p),\n        rn := rmsnorm@wasm(r,eps),\n        rz := mul@wasm(rn,w[\"g2\"]),\n        f13 := free@wasm(rn),\n        g := mixedmatmul@wasm(rz,w[\"wg\"]),\n        u := mixedmatmul@wasm(rz,w[\"wu\"]),\n        f14 := free@wasm(rz),\n        act := swiglu@wasm(g,u),\n        f15 := free@wasm(g), f16 := free@wasm(u),\n        down := mixedmatmul@wasm(act,w[\"wd\"]),\n        f17 := free@wasm(act),\n        out := add@wasm(r,down),\n        f18 := free@wasm(r), f19 := free@wasm(down)\n    },out),\n    stepProbe := (id,probe) -> let({\n        pos := kvposition@wasm(caches),\n        x := embedding@wasm(emb,[id]),\n        z := reduce((a,i) -> let({\n            b := block(a,ws[i],caches[i],pos),\n            observed := probe(i,a,b,gamma,emb,eps),\n            f := free@wasm(a)\n        },b),indices,x),\n        zn := rmsnorm@wasm(z,eps),\n        f0 := free@wasm(z),\n        scaled := mul@wasm(zn,gamma),\n        f1 := free@wasm(zn),\n        logits := tiedlogits@wasm(scaled,emb),\n        f2 := free@wasm(scaled)\n    },logits),\n    step := id -> stepProbe(id,(i,a,b,gamma,emb,eps) -> null),\n    next := id -> let({\n        logits := step(id),\n        token := lastargmax@wasm(logits),\n        f := free@wasm(logits)\n    },token),\n    clear := unused -> map(c -> kvclear@wasm(c),caches),\n    close := unused -> let({\n        c := map(h -> kvfree@wasm(h),caches),\n        w := map(h -> free@wasm(h),weights)\n    },null)\n},{\"step\":step,\"stepProbe\":stepProbe,\"next\":next,\"clear\":clear,\"close\":close})\n";
function clearLlmInspector(tab){
  const s=tab.llm,v=tab.view.llm;
  s.inspection=[];s.latestLogits=null;
  v.inspectStep.replaceChildren();v.inspectStep.disabled=true;v.inspectExport.disabled=true;
  v.inspectBody.replaceChildren();v.inspectBody.textContent='Generate text to inspect real token probabilities.';
}
function renderLayerObservations(tab,record){
  const body=tab.view.llm.inspectBody, layers=record.layers;
  if(!layers?.length)return;
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const f=(v,n=3)=>v==null?'â€”':v.toFixed(n);
  body.append(el('h3','Transformer microscope'));
  const table=el('table'),header=el('tr');
  for(const name of ['Layer','Residual RMS','Update RMS','Cosine','Attention H (bit)','Lens top token'])header.append(el('th',name));table.append(header);
  for(const l of layers){
    const tr=el('tr'),h=l.attention??[],entropy=h.length?h.reduce((a,b)=>a+b.entropyBits,0)/h.length:null;
    const lens=l.lens?.top?.[0];
    for(const x of [String(l.layer),f(l.outputRms),f(l.updateRms),f(l.cosine),f(entropy),lens?JSON.stringify(lens.text)+' (#'+lens.id+')':'â€”'])tr.append(el('td',x));
    table.append(tr);
  }
  body.append(table);
  const detail=el('details');detail.append(el('summary','Attention heads and Logit Lens'));
  const select=el('select');select.setAttribute('aria-label','Inspect transformer layer');
  for(const l of layers){const o=el('option','Layer '+l.layer);o.value=String(l.layer);select.append(o);}
  select.value=String(layers.at(-1).layer);
  const content=el('div');
  const render=()=>{
    content.replaceChildren();const l=layers.find(x=>x.layer===Number(select.value));if(!l)return;
    const heads=l.attention??[];
    content.append(el('p','Attention: each row is one query head, keys are context positions (0-based).'));
    for(const h of heads){
      content.append(el('p','Head '+h.head+' Â· H = '+f(h.entropyBits)+' bit Â· peak key '+h.peakKey+' ('+f(100*h.peakProbability,1)+'%)'));
      const heat=el('div',undefined,'llm-attention-row');
      for(let j=0;j<h.probabilities.length;j++){
        const p=h.probabilities[j],cell=el('span');cell.style.setProperty('background-color','rgba(37,130,220,'+Math.min(1,0.07+0.93*p)+')');
        cell.title='Key '+j+' Â· '+f(100*p,2)+'%';heat.append(cell);
      }
      content.append(heat);
    }
    if(l.lens){
      content.append(el('p','Logit Lens Â· H = '+f(l.lens.entropyBits)+' bit'));
      for(const token of l.lens.top)content.append(el('p',JSON.stringify(token.text)+' Â· #'+token.id+' Â· '+f(100*token.modelProbability,2)+'%'));
    }else content.append(el('p','Logit Lens not measured at this layer.'));
  };
  select.addEventListener('change',render);detail.append(select,content);body.append(detail);render();
}

function renderLlmInspector(tab){
  const s=tab.llm,v=tab.view.llm,record=s.inspection[Number(v.inspectStep.value)];
  if(!record)return;
  const body=v.inspectBody;body.replaceChildren();body.textContent='';
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const fixed=(x,n=3)=>Number.isFinite(x)?x.toFixed(n):'âˆž';
  const label=t=>JSON.stringify(t.text)+' Â· #'+t.id;
  body.append(el('strong','Token '+record.step+': '+label(record.chosen)));
  const summary=el('div',undefined,'llm-inspector-metrics');
  for(const [name,value] of [
    ['Model entropy (T=1)',fixed(record.modelEntropyBits)+' bit'],
    ['Temperature entropy',fixed(record.temperatureEntropyBits)+' bit'],
    ['Sampling entropy',fixed(record.samplingEntropyBits)+' bit'],
    ['Effective vocabulary',fixed(record.effectiveVocab,1)],
    ['Sampling support',String(record.samplingSupport)],
    ['Chosen token surprisal',fixed(record.modelSurprisalBits)+' bit']
  ]){const cell=el('div');cell.append(el('small',name),el('strong',value));summary.append(cell);}
  body.append(summary,el('p','Model probability = full softmax at T=1. Sampling probability = after temperature and filters.'));
  const table=el('table');const header=el('tr');
  for(const name of ['Token / ID','Logit','Model p','Sample p'])header.append(el('th',name));table.append(header);
  for(const item of record.top){
    const tr=el('tr');if(item.id===record.selected)tr.className='llm-chosen';
    tr.append(el('td',label(item)),el('td',fixed(item.logit)));
    for(const probability of [item.modelProbability,item.samplingProbability]){
      const cell=el('td',fixed(100*probability,2)+'%'),track=el('div',undefined,'llm-prob-track'),bar=el('div',undefined,'llm-prob-bar');
      bar.style.setProperty('width',String(Math.min(100,100*probability))+'%');track.append(bar);cell.append(track);tr.append(cell);
    }
    table.append(tr);
  }
  body.append(table,el('p','Entropy history Â· model (T=1) and filtered sampling distribution'));
  const history=el('div',undefined,'llm-entropy-history');
  const scale=Math.log2(record.vocabSize);
  for(const r of s.inspection){
    const line=el('div',undefined,'llm-entropy-row');
    line.append(el('small',String(r.step)),el('small',fixed(r.modelEntropyBits,2)+' / '+fixed(r.samplingEntropyBits,2)+' bit'));
    for(const [value,cls] of [[r.modelEntropyBits,'llm-model-entropy'],[r.samplingEntropyBits,'llm-sample-entropy']]){
      const track=el('div',undefined,'llm-prob-track'),bar=el('div',undefined,'llm-prob-bar '+cls);
      bar.style.setProperty('width',String(scale?Math.min(100,100*value/scale):0)+'%');track.append(bar);line.append(track);
    }
    history.append(line);
  }
  body.append(history);renderLayerObservations(tab,record);
}
function appendLlmInspection(tab,decision,logits,tokenizer,layers){
  const s=tab.llm,v=tab.view.llm;
  const decorate=t=>({...t,text:tokenizer.decode([t.id],false)});
  const record={...decision,step:s.inspection.length+1,chosen:decorate(decision.chosen),top:decision.top.map(decorate),layers:layers?.map(l=>({...l,lens:l.lens?{...l.lens,top:l.lens.top.map(decorate)}:null}))??[]};
  s.inspection.push(record);s.latestLogits=logits;
  const opt=document.createElement('option');opt.value=String(s.inspection.length-1);opt.textContent='Token '+record.step+' Â· '+JSON.stringify(record.chosen.text);
  v.inspectStep.append(opt);v.inspectStep.value=opt.value;v.inspectStep.disabled=false;v.inspectExport.disabled=false;
  renderLlmInspector(tab);
}
function exportLlmInspection(tab){
  const s=tab.llm;if(!s.inspection.length)return;
  const payload={schema:'fjson-llm-inspector-1',model:tab.view.llm.model.value,quantization:'Q'+tab.view.llm.precision.value,backend:s.activeBackend,steps:s.inspection,latestLogits:s.latestLogits};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='fjson-llm-inspector.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Remote model tools are capability-scoped; no Studio native bindings in evaluation.
const agentToolSpecs=[
 ['app_list','List installed apps (metadata only)',{},[]],
 ['app_validate','Validate a declarative FJSON app from an accessible editor',{id:{type:'integer'}},['id']],
 ['app_preview','Open a validated app from an accessible editor without installing it',{id:{type:'integer'}},['id']],
 ['app_test','Test functional state transitions from an accessible editor; each case supplies events and expected final state',{id:{type:'integer'},cases:{type:'array',items:{type:'object',properties:{events:{type:'array',items:{type:'object'}},expected:{}},required:['events','expected'],additionalProperties:false}}},['id','cases']],
 ['app_propose_install','Present a validated app snapshot for explicit user approval; never install directly',{id:{type:'integer'}},['id']],
 ['project_context','Read AGENTS.md at the workspace root and the selected project directory (untrusted project context)',{path:{type:'string'}},['path']],
 ['fs_list','List a directory in the private workspace (empty path is root)',{path:{type:'string'}},['path']],
 ['fs_read','Read a UTF-8 text file in the private workspace',{path:{type:'string'}},['path']],
 ['fs_write','Create a workspace text file with previous:null, or replace it with exact previous contents',{path:{type:'string'},content:{type:'string'},previous:{type:['string','null']}},['path','content','previous']],
 ['fs_mkdir','Create a directory in the private workspace',{path:{type:'string'}},['path']],
 ['studio_list_tabs','List accessible code and JSON tabs',{},[]],
 ['studio_read_tab','Read an accessible tab',{id:{type:'integer'}},['id']],
 ['studio_create_tab','Create a code or data tab',{kind:{type:'string',enum:['fjson','fjnice','json-data']},title:{type:'string'},content:{type:'string'}},['kind','title','content']],
 ['studio_edit_tab','Replace an accessible tab using its exact previous content',{id:{type:'integer'},previous:{type:'string'},content:{type:'string'}},['id','previous','content']],
 ['fjson_eval','Evaluate pure FJSON or FJ@nice in a fresh bounded interpreter',{language:{type:'string',enum:['fjson','fjnice']},source:{type:'string'}},['language','source']]
];
// Minimal declarative application adapter: isolated pure evaluation, text-only output.
// User apps are pure, declarative programs. No HTML, native bindings or implicit I/O.
function appJson(value,depth=0,budget={n:0}){
 if(++budget.n>8192||depth>32)throw Error('App data complexity limit');
 if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return value;
 if(typeof value==='string'&&value.length<=8192)return value;
 if(Array.isArray(value))return value.map(v=>appJson(v,depth+1,budget));
 if(value&&typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value)))return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,appJson(v,depth+1,budget)]));
 throw Error('App state and view must contain only bounded JSON data');
}
function compileUserApp(source,language){
 if(typeof source!=='string'||source.length>32768||!['json','nice'].includes(language))throw Error('Invalid app source');
 const vm=new Interpreter({maxSteps:100000,maxDepth:100});
 const def=vm.eval(language==='nice'?translateNice(source):parseJson(source));
 if(!def||typeof def!=='object'||typeof def.id!=='string'||!(/^[a-z][a-z0-9-]{0,47}$/.test(def.id))||typeof def.name!=='string'||!def.name.trim()||def.name.length>80||typeof def.version!=='string'||def.version.length>32||!Array.isArray(def.permissions)||def.permissions.length!==0||!(def.view instanceof Closure)||!(def.update instanceof Closure)||def.view.minArity!==1||def.view.maxArity!==1||def.update.minArity!==2||def.update.maxArity!==2)throw Error('App requires id, name, version, permissions: [], initialState, view(state), update(state,event)');
 const state=appJson(def.initialState);
 const call=(fn,args)=>{vm.steps=0;return appJson(vm.invoke(fn,args,0));};
 const view=state=>call(def.view,[state]),update=(state,event)=>call(def.update,[state,event]);
 validateAppView(view(state));
 return {id:def.id,name:def.name,version:def.version,kind:'app',singleton:false,user:true,source,language,state,view,update};
}
function validateAppView(node,depth=0,budget={n:0}){
 if(++budget.n>256||depth>16||!node||typeof node!=='object'||Array.isArray(node))throw Error('Invalid UI tree');
 if(!['column','row','text','button','input','slider','select','table','plot','canvas'].includes(node.type))throw Error('Unsupported UI component: '+node.type);
 if(['column','row'].includes(node.type)){
   if(!Array.isArray(node.children))throw Error('Container requires children');
   node.children.forEach(n=>validateAppView(n,depth+1,budget));
 }else{
   if(node.type==='text'&&!['string','number','boolean'].includes(typeof node.text))throw Error('Text requires scalar');
   if(node.type==='button'&&(typeof node.text!=='string'||typeof node.action!=='string'||node.action.length>100))throw Error('Button requires text and action');
   if(node.type==='input'&&(typeof node.action!=='string'||node.action.length>100||typeof node.value!=='string'||node.value.length>2048))throw Error('Input requires action and value');
   if(node.type==='slider'&&(![node.min,node.max,node.step,node.value].every(Number.isFinite)||node.max<=node.min||node.step<=0||node.value<node.min||node.value>node.max||typeof node.action!=='string'||node.action.length>100))throw Error('Invalid slider');
   if(node.type==='select'&&(typeof node.action!=='string'||node.action.length>100||typeof node.value!=='string'||!Array.isArray(node.options)||node.options.length>100||!node.options.every(o=>o&&typeof o.label==='string'&&typeof o.value==='string')||!node.options.some(o=>o.value===node.value)))throw Error('Invalid select');
   if(node.type==='plot'&&(!Array.isArray(node.points)||node.points.length<2||node.points.length>1000||!node.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e100))||!['line','scatter'].includes(node.mode??'line')))throw Error('Invalid plot');
   if(node.type==='canvas'&&(!Number.isInteger(node.width)||!Number.isInteger(node.height)||node.width<1||node.height<1||node.width>64||node.height>64||!Array.isArray(node.pixels)||node.pixels.length!==node.width*node.height||!node.pixels.every(v=>Number.isInteger(v)&&v>=0&&v<=255)))throw Error('Invalid grayscale canvas');
   if(node.type==='table'&&(!Array.isArray(node.headers)||node.headers.length<1||node.headers.length>20||!node.headers.every(h=>typeof h==='string')||!Array.isArray(node.rows)||node.rows.length>100||!node.rows.every(r=>Array.isArray(r)&&r.length===node.headers.length&&r.every(c=>c===null||['string','number','boolean'].includes(typeof c)))))throw Error('Invalid table');
 }
}
// The standalone builder injects an offline worker bundle. Modular Studio uses a module worker.
function createAppWorker(){
 if(typeof Worker==='undefined')throw Error('Web Worker unavailable');
 const source=globalThis.FJSON_APP_WORKER_SOURCE;
 if(typeof source==='string'){
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
 }
 return new Worker(new URL('./app-worker.mjs',document.baseURI),{type:'module'});
}
function makeAppSourceDetails(source,language='nice'){
 if(typeof source!=='string'||!source)return null;
 const details=document.createElement('details');details.className='app-source';
 const summary=document.createElement('summary');summary.textContent=language==='nice'?'FJ@nice source':'FJSON source';
 const code=document.createElement('pre');code.className='app-source-code';code.textContent=source;
 details.append(summary,code);return details;
}
function makeUserAppView(tab,pane){
 const root=document.createElement('article');root.className='help-body';
 const ui=document.createElement('div'),status=document.createElement('p');status.dataset.app='status';
 if(tab.app.handbookPart){
   const controls=document.createElement('div');controls.className='docs-controls';
   const source=document.createElement('button');source.type='button';source.textContent='FJ@nice-Quelltext';
   source.addEventListener('click',()=>openHandbookAppSource(tab.app));
   const link=document.createElement('a');link.textContent='Kapitel im Handbuch';
   link.href='https://jamitzky.github.io/fjson/handbook/#part-'+tab.app.handbookPart;
   link.target='_blank';link.rel='noopener noreferrer';
   controls.append(source,link);root.append(controls);
 }
 root.append(ui,status);pane.append(root);
 let runtime,state;
 function render(node){
   const el=document.createElement(node.type==='button'?'button':['input','slider'].includes(node.type)?'input':node.type==='select'?'select':node.type==='table'?'table':'div');
   if(node.type==='column'||node.type==='row'){el.style.display='flex';el.style.flexDirection=node.type;el.style.gap='8px';node.children.forEach(n=>el.append(render(n)));}
   else if(node.type==='text')el.textContent=String(node.text);
   else if(node.type==='button'){el.type='button';el.textContent=node.text;el.addEventListener('click',()=>dispatch({action:node.action}));}
   else if(node.type==='plot'){
     const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
     svg.setAttribute('viewBox','0 0 360 240');svg.setAttribute('width','100%');svg.setAttribute('role','img');svg.setAttribute('aria-label','Scientific plot');svg.dataset.appPlot='true';
     const points=node.points,xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
     const x=v=>30+310*(v-xmin)/(xmax-xmin||1),y=v=>210-190*(v-ymin)/(ymax-ymin||1);
     const add=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n;};
     add('rect',{x:30,y:20,width:310,height:190,fill:'none',stroke:'currentColor','stroke-opacity':0.35});
     if(node.mode==='scatter')for(const [a,b] of points)add('circle',{cx:x(a),cy:y(b),r:2,fill:'#0d9488'});
     else add('polyline',{points:points.map(p=>x(p[0])+','+y(p[1])).join(' '),fill:'none',stroke:'#0d9488','stroke-width':1.5});
     for(const [a,b,t] of [[30,228,xmin],[340,228,xmax],[5,210,ymin],[5,20,ymax]]){const label=add('text',{x:a,y:b,'font-size':9,fill:'currentColor','text-anchor':a===340?'end':'start'});label.textContent=Number(t.toPrecision(4)).toString();}
     el.append(svg);
   }else if(node.type==='canvas'){
     const canvas=document.createElement('canvas');canvas.width=node.width;canvas.height=node.height;canvas.style.width='100%';canvas.style.maxWidth='480px';canvas.style.imageRendering='pixelated';canvas.setAttribute('aria-label','Scientific grayscale raster');canvas.dataset.appCanvas='true';
     const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');const image=ctx.createImageData(node.width,node.height);
     node.pixels.forEach((v,i)=>{image.data.set([v,v,v,255],4*i);});ctx.putImageData(image,0,0);el.append(canvas);
   }else if(node.type==='table'){
     const head=document.createElement('thead'),body=document.createElement('tbody');
     const row=(values,tag)=>{const tr=document.createElement('tr');for(const v of values){const td=document.createElement(tag);td.textContent=v===null?'':String(v);tr.append(td);}return tr;};
     head.append(row(node.headers,'th'));for(const r of node.rows)body.append(row(r,'td'));el.append(head,body);
   }else{
     if(node.type==='slider'){el.type='range';el.min=String(node.min);el.max=String(node.max);el.step=String(node.step);}
     if(node.type==='select')for(const o of node.options){const option=document.createElement('option');option.value=o.value;option.textContent=o.label;el.append(option);}
     el.value=String(node.value);el.setAttribute('aria-label',node.action);
     el.addEventListener('change',()=>{const value=node.type==='slider'?Number(el.value):el.value.slice(0,2048);if(node.type==='slider'&&(!Number.isFinite(value)||value<node.min||value>node.max))return;if(node.type==='select'&&!node.options.some(o=>o.value===value))return;dispatch({action:node.action,value});});
   }
   return el;
 }
 let worker=null,pending=false,serial=0,timeout=null,disposed=false;
 const controls=document.createElement('div'),stop=document.createElement('button'),restart=document.createElement('button');
 stop.type=restart.type='button';stop.textContent='Stop computation';restart.textContent='Restart app';stop.disabled=true;controls.append(stop,restart);root.append(controls);
 const finish=()=>{if(timeout!==null)clearTimeout(timeout);timeout=null;pending=false;stop.disabled=true;};
 const halt=message=>{finish();worker?.terminate();worker=null;runtime=null;status.textContent=message;};
 tab.view.disposeApp=()=>{disposed=true;halt('Closed');};
 stop.addEventListener('click',()=>halt('Stopped; restart app to continue'));
 restart.addEventListener('click',()=>{if(!disposed){halt('Restarting');ui.replaceChildren();start();}});
 function send(message){
   if(!worker||pending||disposed)return;pending=true;stop.disabled=false;const id=++serial;
   status.textContent='Computingâ€¦';timeout=setTimeout(()=>halt('Computation timed out; restart app to continue'),10000);
   try{worker.postMessage({...message,id});}catch(e){halt(e.message);}
 }
 function dispatch(event){
   if(disposed||pending)return;
   if(worker){send({kind:'event',event:appJson(event)});return;}
   if(!runtime)return;
   try{const next=runtime.update(appJson(state),event),tree=runtime.view(appJson(next));validateAppView(tree);const rendered=render(tree);state=next;ui.replaceChildren(rendered);status.textContent='';}catch(e){status.textContent=e.message;}
 }
 function start(){
   // The synchronous fallback is restricted to environments without Worker (including mock DOM tests).
   if(typeof Worker==='undefined'){
     try{runtime=compileUserApp(tab.app.source,tab.app.language);state=runtime.state;ui.append(render(runtime.view(appJson(state))));status.textContent='Worker unavailable; synchronous mode';}catch(e){status.textContent=e.message;}return;
   }
   try{
     worker=createAppWorker();const active=worker;
     worker.onmessage=({data:m})=>{if(disposed||worker!==active||m.id!==serial||!pending)return;finish();if(m.error){status.textContent=m.error;return;}try{const tree=appJson(m.tree);validateAppView(tree);ui.replaceChildren(render(tree));status.textContent='';}catch(e){halt(e.message);}};
     worker.onerror=e=>{if(worker===active)halt('App worker failed: '+(e.message||'unknown error'));};
     send({kind:'init',source:tab.app.source,language:tab.app.language});
   }catch(e){halt(e.message);}
 }
 start();
}
function openHandbookAppSource(app){
 const tab=addTab('code',false,'nice');
 tab.content=app.source;
 tab.label=app.name+' Â· FJ@nice';
 tab.filename=app.id+'.fjnice';
 tab.dirty=false;
 refreshView(tab);
 renderTabs();
 return tab;
}
function makeHandbookGalleryView(tab,pane){
 const root=document.createElement('article');root.className='help-body handbook-app-gallery';
 const heading=document.createElement('h2');heading.textContent='Handbook Apps';
 const intro=document.createElement('p');intro.textContent='Ein ausfÃ¼hrbares Beispiel pro Handbuchteil. Ã–ffne eine App, untersuche ihren FJ@nice-Quelltext und vergleiche ihn mit dem Handbuch.';
 const search=document.createElement('input');search.type='search';search.placeholder='Teil oder Thema suchen';search.setAttribute('aria-label','Handbook Apps durchsuchen');
 const list=document.createElement('div');root.append(heading,intro,search,list);pane.append(root);
 function draw(){
   const query=search.value.toLocaleLowerCase();list.replaceChildren();
   for(const entry of handbookApps){
     const app=studioApps.get(entry.id);
     if(!(entry.title+' '+entry.name+' '+entry.summary+' '+entry.part).toLocaleLowerCase().includes(query))continue;
     const card=document.createElement('section');card.className='handbook-app-card';
     const title=document.createElement('h3');title.textContent='Teil '+entry.part+' Â· '+entry.title;
     const summary=document.createElement('p');summary.textContent=entry.name+' Â· '+entry.summary;
     const buttons=document.createElement('div');buttons.className='docs-controls';
     const open=document.createElement('button');open.type='button';open.textContent='App Ã¶ffnen';open.addEventListener('click',()=>launchStudioApp(entry.id));
     const source=document.createElement('button');source.type='button';source.textContent='Quelltext';source.addEventListener('click',()=>openHandbookAppSource(app));
     const link=document.createElement('a');link.textContent='Handbuch';link.href='https://jamitzky.github.io/fjson/handbook/'+entry.anchor;link.target='_blank';link.rel='noopener noreferrer';
     buttons.append(open,source,link);card.append(title,summary,makeAppSourceDetails(app.source,app.language),buttons);list.append(card);
   }
 }
 search.addEventListener('input',draw);draw();
}
async function appDirectory(){
 if(!globalThis.navigator?.storage?.getDirectory)throw Error('OPFS unavailable');
 const root=await navigator.storage.getDirectory();return root.getDirectoryHandle('fjson-studio-apps',{create:true});
}
function refreshUserAppMenu(){
 const menu=byId('user-apps');menu.replaceChildren();
 for(const app of studioAv×myÚÚ$z{-®éÜj×&F—fR'VçF–ÖR2W6W"2à¦6öç7B66–VçF–f–46÷W&6W3×²&Æ÷&Vç¢#§²&–B#¢&Æ÷&Vç¢ÖW‡Æ÷&W""Â&æÖR#¢$Æ÷&Vç¢W‡Æ÷&W""Â'fW'6–öâ#¢#ã"Â'W&Ö—76–öç2#¥µÒÂ&–æ—F–Å7FFR#£#‚Â'f–Wr#¥²$gVæ7F–öâ"Å²$&†ò%ÒÅ²$ÆWB"Ç²$7FW#¥²$gVæ7F–öâ"Å²$%ÒÅ²$ÆWB"Ç²$‚#¥²$B"Â$"ÃÒÂ$’#¥²$B"Â$"ÃÒÂ$¢#¥²$B"Â$"Ã%×ÒÅµ²$ÇW2"Â$‚"Å²$F–ÖW2"ÃãÅ²$F–ÖW2"ÃÅ²$Ö–çW2"Â$’"Â$‚%ÕÕÕÒÅ²$ÇW2"Â$’"Å²$F–ÖW2"ÃãÅ²$Ö–çW2"Å²$F–ÖW2"Â$‚"Å²$Ö–çW2"Â$&†ò"Â$¢%ÕÒÂ$’%ÕÕÒÅ²$ÇW2"Â$¢"Å²$F–ÖW2"ÃãÅ²$Ö–çW2"Å²$F–ÖW2"Â$‚"Â$’%ÒÅ²$F–ÖW2"Ã"ãcccccccccccccccRÂ$¢%ÕÕÕÕÕÕÒÂ$G&¦V7F÷'’#¥²$&VGV6R"Å²$gVæ7F–öâ"Å²$62"Â$’%ÒÅ²$ÆWB"Ç²$#¥²$7FW"Å²$vWB"Â$62"Â'%Õ×ÒÇ²'#¢$"Â&6†–â#¥µ²$B"Â$"ÃÒÅ²$B"Â$"Ã%ÒÅ²$vWB"Â$62"Â&6†–â%Õ×ÕÕÒÅ²$&ævR"ÃÒÇ²'#¥³ÃÃÒÂ&6†–â#¦çVÆÇÕÒÂ$ö–çG2#¥²$Ö"Å²$gVæ7F–öâ"Å²$’%ÒÅ²$ÆWB"Ç²$æöFR#¥²$&VGV6R"Å²$gVæ7F–öâ"Å²$æöFR"Â$¢%ÒÅ²$B"Â$æöFR"Ã%ÕÒÅ²$&ævR"Å²$Ö–çW2"Ã“’Â$’%ÕÒÅ²$vWB"Â$G&¦V7F÷'’"Â&6†–â%Õ×ÒÅµ²$B"Â$æöFR"ÃÒÅ²$B"Â$æöFR"ÃÕÕÕÒÅ²$&ævR"ÃÕ×ÒÇ²'G—R#¢&6öÇVÖâ"Â&6†–ÆG&Vâ#¥·²'G—R#¢'FW‡B"Â'FW‡B#¢$Æ÷&Vç¢7—7FVÓ¢WVÆW"GCÓãÂ7FW2Â‚×¢&ö¦V7F–öâ'ÒÇ²'G—R#¢'FW‡B"Â'FW‡B#¢$&†ò'ÒÇ²'G—R#¢'6Æ–FW""Â&7F–öâ#¢'&†ò"Â&Ö–â#£RÂ&Ö‚#£CRÂ'7FW#£Â'fÇVR#¢$&†ò'ÒÇ²'G—R#¢'Æ÷B"Â&ÖöFR#¢&Æ–æR"Â'ö–çG2#¢$ö–çG2'Õ×ÕÕÒÂ'WFFR#¥²$gVæ7F–öâ"Å²$2"Â$R%ÒÅ²$vWB"Â$R"Â'fÇVR%Õ×ÒÂ&ÖæFVÂ#§²&–B#¢&ÖæFVÆ'&÷BÖW‡Æ÷&W""Â&æÖR#¢$ÖæFVÆ'&÷BW‡Æ÷&W""Â'fW'6–öâ#¢#ã"Â'W&Ö—76–öç2#¥µÒÂ&–æ—F–Å7FFR#£Â'f–Wr#¥²$gVæ7F–öâ"Å²$¦ööÒ%ÒÅ²$ÆWB"Ç²$—†VÇ2#¥²$Ö"Å²$gVæ7F–öâ"Å²$–G‚%ÒÅ²$ÆWB"Ç²$#¥²$ÇW2"ÂÓãcRÅ²$F—f–FR"Å²$F–ÖW2"Å²$Ö–çW2"Å²$ÖöB"Â$–G‚"Ã%ÒÃRãUÒÃã#UÒÂ$¦ööÒ%ÕÒÂ$"#¥²$F—f–FR"Å²$F–ÖW2"Å²$Ö–çW2"Å²$fÆö÷""Å²$F—f–FR"Â$–G‚"Ã%ÕÒÃRãUÒÃã#UÒÂ$¦ööÒ%ÒÂ$&W7VÇB#¥²$&VGV6R"Å²$gVæ7F–öâ"Å²$"Â$’%ÒÅ²$ÆWB"Ç²$‚#¥²$B"Â$"ÃÒÂ$’#¥²$B"Â$"ÃÒÂ$â#¥²$B"Â$"Ã%ÒÂ$"#¥²$ÇW2"Å²$F–ÖW2"Â$‚"Â$‚%ÒÅ²$F–ÖW2"Â$’"Â$’%Õ×ÒÅ²$–b"Å²$ÇB"Â$""ÃEÒÅµ²$ÇW2"Å²$Ö–çW2"Å²$F–ÖW2"Â$‚"Â$‚%ÒÅ²$F–ÖW2"Â$’"Â$’%ÕÒÂ$%ÒÅ²$ÇW2"Å²$F–ÖW2"Ã"Å²$F–ÖW2"Â$‚"Â$’%ÕÒÂ$"%ÒÅ²$ÇW2"Â$â"ÃÕÒÂ$%ÕÕÒÅ²$&ævR"Ã…ÒÅ³ÃÃÕ×ÒÅ²$–b"Å²$W"Å²$B"Â$&W7VÇB"Ã%ÒÃ…ÒÃÅ²$F–ÖW2"Ã3Å²$B"Â$&W7VÇB"Ã%ÕÕÕÕÒÅ²$&ævR"ÃCEÕ×ÒÇ²'G—R#¢&6öÇVÖâ"Â&6†–ÆG&Vâ#¥·²'G—R#¢'FW‡B"Â'FW‡B#¢$ÖæFVÆ'&÷B&Wf–Ws¢"‚"Â‚—FW&F–öç2'ÒÇ²'G—R#¢'6Æ–FW""Â&7F–öâ#¢'¦ööÒ"Â&Ö–â#£Â&Ö‚#£BÂ'7FW#£ãRÂ'fÇVR#¢$¦ööÒ'ÒÇ²'G—R#¢&6çf2"Â'v–GF‚#£"Â&†V–v‡B#£"Â'—†VÇ2#¢$—†VÇ2'Õ×ÕÕÒÂ'WFFR#¥²$gVæ7F–öâ"Å²$2"Â$R%ÒÅ²$vWB"Â$R"Â'fÇVR%Õ××Ó°¦6öç7B7GVF–ô3ÖæWrÖ…°¢²v†æF&öö²ÖvÆÆW'’rÇ¶–C¢v†æF&öö²ÖvÆÆW'’rÆæÖS¢t†æF&öö²2rÆ¶–æC¢vrÇ6–ævÆWFöã§G'VWÕÒÀ¢²vÆ÷&Vç¢ÖW‡Æ÷&W"rÇ¶–C¢vÆ÷&Vç¢ÖW‡Æ÷&W"rÆæÖS¢tÆ÷&Vç¢W‡Æ÷&W"rÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6RÆFV6Æ&F—fS§G'VRÆÆæwVvS¢v§6öârÇ6÷W&6S¤¥4ôâç7G&–æv–g’‡66–VçF–f–46÷W&6W2æÆ÷&Vç¢—ÕÒÀ¢²vÖæFVÆ'&÷BÖW‡Æ÷&W"rÇ¶–C¢vÖæFVÆ'&÷BÖW‡Æ÷&W"rÆæÖS¢tÖæFVÆ'&÷BW‡Æ÷&W"rÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6RÆFV6Æ&F—fS§G'VRÆÆæwVvS¢v§6öârÇ6÷W&6S¤¥4ôâç7G&–æv–g’‡66–VçF–f–46÷W&6W2æÖæFVÂ—ÕÒÀ¢²v¢ÖF–fgW6–öâÖÆ"rÇ¶–C¢v¢ÖF–fgW6–öâÖÆ"rÆæÖS¢td¥4ôâô¢F–fgW6–öâÆ"rÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6WÕÒÀ¢²v¢×FRÖF–fgW6–öârÇ¶–C¢v¢×FRÖF–fgW6–öârÆæÖS¢td¥4ôâô¢BF–fgW6–öârÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6WÕÒÀ¢²v¢×FRÖ'W&vW'2rÇ¶–C¢v¢×FRÖ'W&vW'2rÆæÖS¢td¥4ôâô¢'W&vW'2rÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6WÕÒÀ¢²v¢×FRÖ¶GbrÇ¶–C¢v¢×FRÖ¶GbrÆæÖS¢td¥4ôâô¢¶EbrÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6WÕÒÀ¢²wv÷&·76RrÇ¶–C¢wv÷&·76RrÆæÖS¢tf–ÆRW‡Æ÷&W"rÆ¶–æC¢vrÇ6–ævÆWFöã§G'VWÕÒÀ¢²vÖÖævW"rÇ¶–C¢vÖÖævW"rÆæÖS¢tÖævW"rÆ¶–æC¢vrÇ6–ævÆWFöã§G'VWÕÒÀ¢²w6ÖöÆÆÒrÇ¶–C¢w6ÖöÆÆÒrÆæÖS¢u6ÖöÄÄÒW‡Æ÷&W"rÆ¶–æC¢vÆÆÒrÇ6–ævÆWFöã§G'VWÕÒÀ¢²vvVçBrÇ¶–C¢vvVçBrÆæÖS¢u7GVF–òvVçBrÆ¶–æC¢vvVçBrÇ6–ævÆWFöã¦fÇ6WÕÒÀ¢²vFö72rÇ¶–C¢vFö72rÆæÖS¢u&VfW&Væ6RrÆ¶–æC¢vFö72rÇ6–ævÆWFöã§G'VWÕÒÀ¢²vgVæ7F–öâÖW‡Æ÷&W"rÇ¶–C¢vgVæ7F–öâÖW‡Æ÷&W"rÆæÖS¢tgVæ7F–öâW‡Æ÷&W"rÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6RÀ¢6÷W&6S¢vÖ‡‚Óâ×Æ—GVFR¢‡66ÆR¢‚•ã"Â‡2’rÆÆæwVvS¢væ–6RwÕÐ¥Ò“°¦f÷"†6öç7BVçG'’öb†æF&öö´2—°¢7GVF–ô2ç6WB†VçG'’æ–BÇ¶–C¦VçG'’æ–BÆæÖS¢uFV–Âr¶VçG'’ç'B²r+rr¶VçG'’çF—FÆRÆ¶–æC¢vrÇ6–ævÆWFöã¦fÇ6RÀ¢FV6Æ&F—fS§G'VRÆÆæwVvS¢væ–6RrÇ6÷W&6S¦VçG'’ç6÷W&6RÆ†æF&ööµ'C¦VçG'’ç'GÒ“°§Ð¦gVæ7F–öâÆVæ6…7GVF–ô†–B—°¢6öç7B×7GVF–ô2ævWB†–B“¶–b‚—F‡&÷rW'&÷"‚uVæ¶æ÷vâr“°¢6Æ÷6TÆÄÖVçW2‚“°¢6öç7BW†—7F–æsÖç6–ævÆWFöâbgF'2æf–æB‡CÓçBæòæ–CÓÓÖ–B“°¢&WGW&âW†—7F–æsò†7F—fFUF"†W†—7F–ær’ÆW†—7F–ær“¦FEF"†æ¶–æBÆfÇ6RÂv§6öârÆ“°§Ð¦f÷"†6öç7B–Böb²w6ÖöÆÆÒrÂvvVçBrÂvgVæ7F–öâÖW‡Æ÷&W"rÂvÖÖævW"rÂwv÷&·76RrÂvÆ÷&Vç¢ÖW‡Æ÷&W"rÂvÖæFVÆ'&÷BÖW‡Æ÷&W"rÂv†æF&öö²ÖvÆÆW'’rÂv¢ÖF–fgW6–öâÖÆ"rÂv¢×FRÖF–fgW6–öârÂv¢×FRÖ'W&vW'2rÂv¢×FRÖ¶GbuÒ–'”–B‚vÒr¶–B“òæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“ÓæÆVæ6…7GVF–ô†–B’“°¦'”–B‚v×&Wf–WrÖVF—F÷"r’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç&Vv—7FW$VF—F÷$‡G'VR’“°¦'”–B‚v×&Vv—7FW"ÖVF—F÷"r’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç&Vv—7FW$VF—F÷$†fÇ6R’“°¦'”–B‚v×WFFRÖVF—F÷"r’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç&Vv—7FW$VF—F÷$†fÇ6RÇG'VR’“°¦'”–B‚v×6fR×v÷&·76Rr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç¶6Æ÷6TÆÄÖVçW2‚“·6fUv÷&·76TVF—F÷"‚“·Ò“°¦'”–B‚v×6fRÖÆÂ×v÷&·76Rr“òæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç¶6Æ÷6TÆÄÖVçW2‚“·6fTÆÅv÷&·76R‚“·Ò“°¦6Æ÷6TÖVçR†æWtÖVçT6öçFVçBÆæWtÖVçT'WGFöâ“°¦æWtÖVçT'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’ÓâFövvÆTÖVçR†æWtÖVçT6öçFVçBÆæWtÖVçT'WGFöâ’“°¦gVæ7F–öâ6öçfW'D6öFR‡F&vWB’°¢G'’°¢6öç7Bg&öÒÒ7F—fS°¢–b‚g&öÒÇÂ²vFFrÂvFö72rÂvÆÆÒrÂvvVçBrÂvuÒæ–æ6ÇVFW2†g&öÒæ¶–æB’’&WGW&ã°¢6öç7Bæ–6RÒg&öÒæÆæwVvRÓÓÒvæ–6Rs°¢–b‡F&vWBÓÓÒg&öÒæÆæwVvR’²6WE7FGW2‚t&—GFR§VW'7BV–æVâF"FW"æFW&Vâ7&6†RW7|:F†ÆVârÂG'VR“²&WGW&ã²Ð¢6öç7B6öçfW'FVBÒæ–6Ròf÷&ÖDf§6öâ„¥4ôâç7G&–æv–g’‡G&ç6ÆFTæ–6R†g&öÒæ6öçFVçBÆF–ÆV7D÷W&F÷'2†g&öÒ’’’Æf÷&ÖEv–GF‚’¢f÷&ÖDæ–6R†6÷&UFôæ–6R‡'6T§6öâ†g&öÒæ6öçFVçB’’Æf÷&ÖEv–GF‚ÆF–ÆV7D÷W&F÷'2†g&öÒ’“°¢6öç7BF"ÒFEF"†g&öÒæ¶–æBÂfÇ6RÂæ–6Ròv§6öâr¢væ–6Rr“°¢F"æ6öçFVçBÒ6öçfW'FVC°¢F"æÖöGVÆRÒg&öÒæÖöGVÆS°¢F"æF–ÆV7BÒg&öÒæF–ÆV7C°¢F"æF—'G’ÒG'VS°¢7F—fFUF"‡F"“°¢6WE7FGW2‚|9Æ&W'6WG§Vær–âæWVVÒF"v\;fffæWBr“°¢Ò6F6‚†W'&÷"’²6WE7FGW2†W'&÷"ææÖR²s¢r²W'&÷"æÖW76vRÂG'VR“²Ð§Ð¦gVæ7F–öâf÷&ÖD7F—fR†ÆæwVvR’°¢G'’°¢6öç7BF#Ö7F—fS°¢–b‚F'ÇÅ²vFö72rÂvÆÆÒrÂvvVçBrÂvuÒæ–æ6ÇVFW2‡F"æ¶–æB—ÇÇF"æÆæwVvRÓÖÆæwVvR—&WGW&ã°¢F"æ6öçFVçCÖÆæwVvSÓÓÒvæ–6Rsöf÷&ÖDæ–6R‡F"æ6öçFVçBÆf÷&ÖEv–GF‚ÆF–ÆV7D÷W&F÷'2‡F"’“¦f÷&ÖDf§6öâ‡F"æ6öçFVçBÆf÷&ÖEv–GF‚“°¢F"æF—'G“×G'VS¶7F—fFUF"‡F"“·6WE7FGW2‚uVVÆÇFW‡Bf÷&ÖF–W'Br“°¢Ö6F6‚†W'&÷"—·6WE7FGW2†W'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·Ð§Ð¦gVæ7F–öâ7F–öâ†–BÆfâ—¶'”–B†–B“òæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç¶6Æ÷6TÆÄÖVçW2‚“¶fâ‚“·Ò“·Ð¦7F–öâ‚wFòÖæ–6RrÂ‚“Óæ6öçfW'D6öFR‚væ–6Rr’“°¦7F–öâ‚wFòÖf§6öârÂ‚“Óæ6öçfW'D6öFR‚v§6öâr’“°¦7F–öâ‚vf÷&ÖBÖ§6öârÂ‚“Óæf÷&ÖD7F—fR‚v§6öâr’“°¦7F–öâ‚vf÷&ÖBÖ6öFRrÂ‚“Óæf÷&ÖD7F—fR‚væ–6Rr’“°¦'”–B‚w'Vâr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç¶6Æ÷6TÆÄÖVçW2‚“·'Vä7F—fR‚“·Ò“°¦7–æ2gVæ7F–öâ6†V6µvV$uR‚—°¢6öç7BF#×¶Æ&VÃ¢uvV$uRF–væ÷7F–72wÒÆ'VffW'3ÕµÓ¶ÆWBFWf–6SÖçVÆÂÇ66÷SÖfÇ6S°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“°¢G'—°¢6öç7BwSÖvÆö&ÅF†—2ææf–vF÷#òæwS°¢–b‚wR—F‡&÷rW'&÷"‚uvV$uRVæf–Æ&ÆRâW6R7W'&VçB†&Gv&RÖ66VÆW&FVB'&÷w6W"–â6V7W&R6öçFW‡B„…EE2÷"Æö6Æ†÷7B’âr“°¢6öç7BFFW#Öv—BwRç&WVW7DFFW"‡·÷vW%&VfW&Væ6S¢v†–v‚×W&f÷&Öæ6RwÒ“°¢–b‚FFW"—F‡&÷rW'&÷"‚tæòvV$uRFFW"f–Æ&ÆS²6†V6²'&÷w6W"uRF–væ÷7F–72æBG&—fW"âr“°¢6öç7B–æfóÖFFW"æ–æfòÆÆ–Ö—G3ÖFFW"æÆ–Ö—G3°¢FWf–6SÖv—BFFW"ç&WVW7DFWf–6R‚“°¢FWf–6RçW6„W'&÷%66÷R‚wfÆ–FF–öâr“·66÷S×G'VS°¢6öç7BW6vSÖvÆö&ÅF†—2äuT'VffW%W6vRÆÖöFSÖvÆö&ÅF†—2äuTÖÖöFS°¢6öç7BÖ¶SÒ‡6—¦RÆfÆw2“Óç¶6öç7B#ÖFWf–6Ræ7&VFT'VffW"‡·6—¦RÇW6vS¦fÆw7Ò“¶'VffW'2çW6‚†"“·&WGW&â#·Ó°¢6öç7BƒÖÖ¶Rƒ"ÇW6vRå5Dõ$tWÇW6vRä4õ•ôE5B’ÇsÖÖ¶RƒC‚ÇW6vRå5Dõ$tWÇW6vRä4õ•ôE5B“°¢6öç7B“ÖÖ¶RƒbÇW6vRå5Dõ$tWÇW6vRä4õ•õ5$2’Ç&VCÖÖ¶RƒbÇW6vRä4õ•ôE5GÇW6vRäÔõ$TB“°¢FWf–6RçVWVRçw&—FT'VffW"‡‚ÃÆæWrfÆöC3$'&’…³Ã"Ã5Ò’“°¢FWf–6RçVWVRçw&—FT'VffW"‡rÃÆæWrfÆöC3$'&’…³Ã"Ã2ÂÓÃÂÓÃ"ÃÃ"ÃÃÃÒ’“°¢6öç7BÖöGVÆSÖFWf–6Ræ7&VFU6†FW$ÖöGVÆR‡¶6öFS ¢tw&÷Wƒ’&–æF–ærƒ’f#Ç7F÷&vRÇ&VCâƒ¢'&“Æc3#ãµÆâr°¢tw&÷Wƒ’&–æF–ærƒ’f#Ç7F÷&vRÇ&VCâs¢'&“Æc3#ãµÆâr°¢tw&÷Wƒ’&–æF–ærƒ"’f#Ç7F÷&vRÇ&VE÷w&—FSâ“¢'&“Æc3#ãµÆâr°¢t6ö×WFRv÷&¶w&÷W÷6—¦RƒB’fâÖ–â„'V–ÇF–â†vÆö&Åö–çfö6F–öåö–B’–C¢fV33ÇS3#â’µÆâr°¢rÆWB¢Ò–Bçƒ²–b†¢ãÒGR’²&WGW&ã²ÕÆâr°¢rf"7VÒÒã²f÷"‡f"²ÒS²²Â7S²²Ò²²R’²7VÒÒ7VÒ²u¶¢£7R¶µÒ§…¶µÓ²ÕÆâr°¢r•¶¥ÒÒ7VÓµÆçÒp¢Ò“°¢6öç7B—VÆ–æSÖv—BFWf–6Ræ7&VFT6ö×WFU—VÆ–æT7–æ2‡¶Æ–÷WC¢vWFòrÆ6ö×WFS§¶ÖöGVÆRÆVçG'•ö–çC¢vÖ–âw×Ò“°¢6öç7Bw&÷WÖFWf–6Ræ7&VFT&–æDw&÷W‡¶Æ–÷WC§—VÆ–æRævWD&–æDw&÷WÆ–÷WBƒ’ÆVçG&–W3¥·‚ÇrÇ•ÒæÖ‚†'VffW"Æ&–æF–ær“Óâ‡¶&–æF–ærÇ&W6÷W&6S§¶'VffW'×Ò’—Ò“°¢6öç7BVæ6öFW#ÖFWf–6Ræ7&VFT6öÖÖæDVæ6öFW"‚’Ç73ÖVæ6öFW"æ&Vv–ä6ö×WFU72‚“°¢72ç6WE—VÆ–æR‡—VÆ–æR“·72ç6WD&–æDw&÷WƒÆw&÷W“·72æF—7F6…v÷&¶w&÷W2ƒ“·72æVæB‚“°¢Væ6öFW"æ6÷”'VffW%Fô'VffW"‡’ÃÇ&VBÃÃb“¶FWf–6RçVWVRç7V&Ö—B…¶Væ6öFW"æf–æ—6‚‚•Ò“°¢6öç7BfÆ–FF–öãÖv—BFWf–6Rç÷W'&÷%66÷R‚“·66÷SÖfÇ6S¶–b‡fÆ–FF–öâ—F‡&÷rW'&÷"‡fÆ–FF–öâæÖW76vR“°¢v—B&VBæÖ7–æ2†ÖöFRå$TB“°¢6öç7B7GVÃÔ'&’æg&öÒ†æWrfÆöC3$'&’‡&VBævWDÖVE&ævR‚’’“·&VBçVæÖ‚“°¢6öç7BW‡V7FVCÕ³BÂÓBÃ‚ÃÓ°¢–b‚7GVÂæWfW'’‚‡bÆ’“ÓçcÓÓÖW‡V7FVE¶•Ò’—F‡&÷rW'&÷"‚uvV$uRÖG&—‚×fV7F÷"6Öö¶RFW7BÖ—6ÖF6ƒ¢r¶7GVÂæ¦ö–â‚rÂr’“°¢6öç7B&W÷'C×¶6ö×WFUFW7C¢w76VBrÆFFW#§·fVæF÷#¦–æfóòçfVæF÷#óòrrÆ&6†—FV7GW&S¦–æfóòæ&6†—FV7GW&SóòrrÆFWf–6S¦–æfóòæFWf–6SóòrrÆFW67&—F–öã¦–æfóòæFW67&—F–öãóòrrÆ—4fÆÆ&6´FFW#¦–æfóòæ—4fÆÆ&6´FFW#óöFFW"æ—4fÆÆ&6´FFW#óöçVÆÇÒÆfVGW&W3§·6†FW$cc¦FFW"æfVGW&W2æ†2‚w6†FW"Öcbr’ÇF–ÖW7F×VW'“¦FFW"æfVGW&W2æ†2‚wF–ÖW7F××VW'’r—ÒÆÆ–Ö—G3§¶Ö„'VffW%6—¦S¦Æ–Ö—G2æÖ„'VffW%6—¦RÆÖ…7F÷&vT'VffW$&–æF–æu6—¦S¦Æ–Ö—G2æÖ…7F÷&vT'VffW$&–æF–æu6—¦RÆÖ„6ö×WFT–çfö6F–öç5W%v÷&¶w&÷W¦Æ–Ö—G2æÖ„6ö×WFT–çfö6F–öç5W%v÷&¶w&÷WÆÖ„6ö×WFUv÷&¶w&÷W7F÷&vU6—¦S¦Æ–Ö—G2æÖ„6ö×WFUv÷&¶w&÷W7F÷&vU6—¦RÆÖ…7F÷&vT'VffW'5W%6†FW%7FvS¦Æ–Ö—G2æÖ…7F÷&vT'VffW'5W%6†FW%7FvWÒÇ&W7VÇC¦7GVÂÆW‡V7FVGÓ°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"Ä¥4ôâç7G&–æv–g’‡&W÷'BÆçVÆÂÃ"’ÆfÇ6R“·6WE7FGW2‚uvV$uR6ö×WFRFW7B76VBr“°¢Ö6F6‚†W'&÷"—·6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"ÆW'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·6WE7FGW2†W'&÷"æÖW76vRÇG'VR“·Ð¢f–æÆÇ—¶–b‡66÷RbfFWf–6R—G'—¶v—BFWf–6Rç÷W'&÷%66÷R‚“·Ö6F6‡·Öf÷"†6öç7B"öb'VffW'2–"æFW7G&÷’‚“¶FWf–6SòæFW7G&÷’‚“·Ð§Ð¦7F–öâ‚wvV&wRÖ6†V6²rÂ‚“Óæ6†V6µvV$uR‚’“°¦7–æ2gVæ7F–öâ6†V6´wU7FVæ6–Â‚—°¢6öç7BF#×¶Æ&VÃ¢uvV$uRd¥4ôâô¢7FVæ6–ÂwÓ¶ÆWBFWf–6SÖçVÆÃ°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“°¢G'—°¢–b‚æf–vF÷"æwR—F‡&÷rW'&÷"‚uvV$uRVæf–Æ&ÆS²W6R…EE2÷"Æö6Æ†÷7Br“°¢6öç7BFFW#Öv—Bæf–vF÷"æwRç&WVW7DFFW"‡·÷vW%&VfW&Væ6S¢v†–v‚×W&f÷&Öæ6RwÒ“°¢–b‚FFW"—F‡&÷rW'&÷"‚tæòvV$uRFFW"f–Æ&ÆRr“°¢FWf–6SÖv—BFFW"ç&WVW7DFWf–6R‚“°¢6öç7B66W3ÕµÓ°¢f÷"†6öç7B·v–GF‚Æ†V–v‡BÆ&÷VæF'•Òöbµ³2Ã2ÂwW&–öF–2uÒÅ³ÃrÂwW&–öF–2uÒÅ³ÃrÂvF—&–6†ÆWBuÕÒ—°¢6öç7B–çWCÔfÆöC3$'&’æg&öÒ‡¶ÆVæwFƒ§v–GF‚¦†V–v‡GÒÂ…òÆ’“ÓäÖF‚æg&÷VæB„ÖF‚ç6–â†’¢ã3’¶’¢ãr’“°¢6öç7BÇ†Òã#RÇfÇVSÒÒãsRÇ7FW3Ós°¢ÆWBW‡V7FVCÖ–çWC°¢f÷"†ÆWB7FWÓ·7FWÇ7FW3·7FW²²—°¢6öç7BæW‡CÖæWrfÆöC3$'&’†–çWBæÆVæwF‚“°¢6öç7BvWCÒ‡‚Ç’“Óç°¢–b†&÷VæF'“ÓÓÒwW&–öF–2r—&WGW&âW‡V7FVE²‚‡’¶†V–v‡B’V†V–v‡B’§v–GF‚²‡‚·v–GF‚’Wv–GF…Ó°¢&WGW&âƒÃÇÇ“ÃÇÇƒã×v–GF‡ÇÇ“ãÖ†V–v‡CôÖF‚æg&÷VæB‡fÇVR“¦W‡V7FVE·’§v–GF‚·…Ó°¢Ó°¢f÷"†ÆWB“Ó·“Æ†V–v‡C·’²²–f÷"†ÆWBƒÓ·ƒÇv–GFƒ·‚²²—°¢6öç7B“×’§v–GF‚·‚Æ3ÖW‡V7FVE¶•Ó°¢6öç7BÆÔÖF‚æg&÷VæB„ÖF‚æg&÷VæB„ÖF‚æg&÷VæB†vWB‡‚ÓÇ’’¶vWB‡‚³Ç’’’¶vWB‡‚Ç’Ó’’¶vWB‡‚Ç’³’ÔÖF‚æg&÷VæBƒB¦2’“°¢æW‡E¶•ÓÔÖF‚æg&÷VæB†2´ÖF‚æg&÷VæB„ÖF‚æg&÷VæB†Ç†’¦Æ’“°¢Ð¢W‡V7FVCÖæW‡C°¢Ð¢6öç7B7GVÃÖv—B'VäwT†VE7FVæ6–Ã&B†FWf–6RÆ–çWBÇv–GF‚Æ†V–v‡BÆÇ†Ç·7FW2Æ&÷VæF'’ÇfÇVWÒ“°¢6öç7BÖ„'4W'&÷#Ö7GVÂæFFç&VGV6R‚†ÒÇ‚Æ’“ÓäÖF‚æÖ‚†ÒÄÖF‚æ'2‡‚ÖW‡V7FVE¶•Ò’’Ã“°¢–b†Ö„'4W'&÷#ã&RÓR—F‡&÷rW'&÷"‚uvV$uR7FVæ6–ÂÖ—6ÖF6‚f÷"r¶&÷VæF'’²rr·v–GF‚²w‚r¶†V–v‡B²s¢r¶Ö„'4W'&÷"“°¢66W2çW6‚‡·v–GF‚Æ†V–v‡BÆ&÷VæF'’Ç7FW2ÆÖ„'4W'&÷'Ò“°¢Ð¢6öç7B&W÷'C×·76VC§G'VRÆ&6¶VæC¢wvV&wRÖc3"rÆFFW#§·fVæF÷#¦FFW"æ–æfóòçfVæF÷#óòrrÆ&6†—FV7GW&S¦FFW"æ–æfóòæ&6†—FV7GW&SóòrrÆ—4fÆÆ&6´FFW#¦FFW"æ–æfóòæ—4fÆÆ&6´FFW#óöçVÆÇÒÆ66W7Ó°¢VæD÷WGWB‡F"Ä¥4ôâç7G&–æv–g’‡&W÷'BÆçVÆÂÃ"’ÆfÇ6R“·6WE7FGW2‚uvV$uRd¥4ôâô¢7FVæ6–Â76VBr“°¢Ö6F6‚†W'&÷"—¶VæD÷WGWB‡F"ÆW'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·6WE7FGW2†W'&÷"æÖW76vRÇG'VR“·Ð¢f–æÆÇ—¶FWf–6SòæFW7G&÷’‚“·Ð§Ð¦7F–öâ‚vwR×7FVæ6–ÂÖ6†V6²rÂ‚“Óæ6†V6´wU7FVæ6–Â‚’“°¦ÆWBwUfW&–f–6F–öä7F—fSÖfÇ6S°¦7–æ2gVæ7F–öâ6†V6´wUG&ç6f÷&ÖW"‚—°¢–b†wUfW&–f–6F–öä7F—fR—&WGW&ã°¢wUfW&–f–6F–öä7F—fS×G'VS¶6öç7BF#×¶Æ&VÃ¢uvV$uRG&ç6f÷&ÖW"6VÆb×FW7BwÓ¶ÆWBFWf–6SÖçVÆÃ°¢G'—°¢–b‚vÆö&ÅF†—2ææf–vF÷#òæwR—F‡&÷rW'&÷"‚uvV$uRVæf–Æ&ÆS²W6R…EE2÷"Æö6Æ†÷7Br“°¢6öç7BFFW#Öv—Bæf–vF÷"æwRç&WVW7DFFW"‡·÷vW%&VfW&Væ6S¢v†–v‚×W&f÷&Öæ6RwÒ“°¢–b‚FFW"—F‡&÷rW'&÷"‚tæòvV$uRFFW"f–Æ&ÆRr“°¢FWf–6SÖv—BFFW"ç&WVW7DFWf–6R‚“°¢6öç7B7F'FVC×W&f÷&Öæ6Rææ÷r‚’Ç&W÷'CÖv—BfW&–g”wUG&ç6f÷&ÖW"†FWf–6R“°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"Ä¥4ôâç7G&–æv–g’‡²ââç&W÷'BÆVÆ6VD×3§W&f÷&Öæ6Rææ÷r‚’×7F'FVBÆFFW#§·fVæF÷#¦FFW"æ–æfóòçfVæF÷#óòrrÆ&6†—FV7GW&S¦FFW"æ–æfóòæ&6†—FV7GW&SóòrrÆ—4fÆÆ&6´FFW#¦FFW"æ–æfóòæ—4fÆÆ&6´FFW#óöçVÆÇ×ÒÆçVÆÂÃ"’ÆfÇ6R“°¢6WE7FGW2‚tuRG&ç6f÷&ÖW"6VÆb×FW7B76VB+rr·&W÷'Bæ66T6÷VçB²r66W2r“°¢Ö6F6‚†W'&÷"—·6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"ÆW'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·6WE7FGW2†W'&÷"æÖW76vRÇG'VR“·Ð¢f–æÆÇ—¶FWf–6SòæFW7G&÷’‚“¶wUfW&–f–6F–öä7F—fSÖfÇ6S·Ð§Ð¦7F–öâ‚vwR×G&ç6f÷&ÖW"Ö6†V6²rÂ‚“Óæ6†V6´wUG&ç6f÷&ÖW"‚’“°¦7–æ2gVæ7F–öâ–æ—F–Æ—¦TwR‚—°¢6öç7BfW'6–öãÒ²¶wUfW'6–öã¶ÆWBFWf–6SÖçVÆÃ°¢G'—°¢–b‚vÆö&ÅF†—2ææf–vF÷#òæwR—F‡&÷rW'&÷"‚uvV$uRVæf–Æ&ÆS²W6R…EE2÷"Æö6Æ†÷7Br“°¢6öç7BFFW#Öv—Bæf–vF÷"æwRç&WVW7DFFW"‡·÷vW%&VfW&Væ6S¢v†–v‚×W&f÷&Öæ6RwÒ“°¢–b‚FFW"—F‡&÷rW'&÷"‚tæòvV$uRFFW"f–Æ&ÆRr“°¢FWf–6SÖv—BFFW"ç&WVW7DFWf–6R‚“°¢–b‡fW'6–öâÓÖwUfW'6–öâ—¶FWf–6RæFW7G&÷’‚“·&WGW&ã·Ð¢6öç7B6æF–FFSÖ7&VFTwUFVç6÷$&Væ†FWf–6RÇ¶6†&vS¦ãÓç¶–b†–çFW'&WFW"ç7FW2¶ãæ–çFW'&WFW"æÖ…7FW2—¶–çFW'&WFW"ç7FW3Ö–çFW'&WFW"æÖ…7FW3¶–çFW'&WFW"çF–6²ƒ“·Ö–çFW'&WFW"ç7FW2³Öã·×Ò“°¢wT&Væòæ6Æ÷6R‚“¶wT&VæÖ6æF–FFS¶FWf–6SÖçVÆÃ·6WE7FGW2‚uvV$uR&Væ–æ—F–Æ—¦VBr“°¢Ö6F6‚†W'&÷"—¶FWf–6SòæFW7G&÷’‚“¶–b‡fW'6–öãÓÓÖwUfW'6–öâ—6WE7FGW2†W'&÷"æÖW76vRÇG'VR“·Ð§Ð¦7–æ2gVæ7F–öâ&VDwR‚—°¢–b†7F—fSòæ¶–æBÓÒvFFr—·6WE7FGW2‚u6VÆV7B¥4ôâÖFFF"v—F‚²&&–æF–ær#¢'&W7VÇB'ÒrÇG'VR“·&WGW&ã·Ð¢6öç7BF#Ö7F—fRÇfW'6–öãÖwUfW'6–öâÆ&VæÖwT&Væ°¢G'—°¢6öç7B&W×'6T§6öâ‡F"æ6öçFVçB“°¢–b‡G—Vöb&Wòæ&–æF–ærÓÒw7G&–ærwÇÂõå´Õ¦×¥õÕ´Õ¦×£Ó•õÒ¢BòçFW7B‡&Wæ&–æF–ær’—F‡&÷rG—TW'&÷"‚tuR&VF&6²&WV—&W2vÆö&Â&–æF–æræÖRr“°¢6öç7BƒÖ–çFW'&WFW"ævÆö&Âç&W6öÇfR‚tr·&Wæ&–æF–ær“°¢6öç7B&W7VÇCÖv—B&WV—&TwR‚’ç&VB†‚“°¢–b‡fW'6–öâÓÖwUfW'6–öçÇÆ&VæÓÖwT&Væ—&WGW&ã°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"Ä¥4ôâç7G&–æv–g’‡&W7VÇBÆçVÆÂÃ"’ÆfÇ6R“·6WE7FGW2‚tuR&VF&6²6ö×ÆWFRr“°¢Ö6F6‚†W'&÷"—¶–b‡fW'6–öãÓÓÖwUfW'6–öâ—6WE7FGW2†W'&÷"æÖW76vRÇG'VR“·Ð§Ð¦7F–öâ‚vwRÖ–æ—BrÂ‚“Óæ–æ—F–Æ—¦TwR‚’“°¦7F–öâ‚vwR×&VBrÂ‚“Óç&VDwR‚’“°¦7F–öâ‚vwRÖ6Æ÷6RrÂ‚“Óç¶6Æ÷6TwR‚“·6WE7FGW2‚uvV$uR&Væ6Æ÷6VBr“·Ò“° ¦7F–öâ‚w'VâÖÆÆÒ×7FWrÂ‚“Óç¶–b‡&W&–æuvV–v‡G2—·6WE7FGW2‚tf–æ—6‚vV–v‡B&W&F–öâf—'7BrÇG'VR“·&WGW&ã·ÖÆÆÕ'Vä'VFvWCÓS·G'—·'Vä7F—fR‚“·Öf–æÆÇ—¶ÆÆÕ'Vä'VFvWCÖçVÆÃ·×Ò“°¦7–æ2gVæ7F–öâvVæW&FUFW‡B‚—°¢–b†vVæW&F–öä7F—fWÇÇ&W&–æuvV–v‡G2—·6WE7FGW2‚tæ÷F†W"ÖöFVÂ÷W&F–öâ—27F—fRrÇG'VR“·&WGW&ã·Ð¢–b†7F—fSòæ¶–æBÓÒvFFr—·6WE7FGW2‚u6VÆV7B¥4ôâÖFFvVæW&F–öâ&WVW7BrÇG'VR“·&WGW&ã·Ð¢6öç7BF#Ö7F—fRÇfW'6–öãÒ²¶vVæW&F–öåfW'6–öâÇ6W76–öãÖ–çFW'&WFW#°¢6öç7B7W'&VçCÒ‚“ÓçfW'6–öãÓÓÖvVæW&F–öåfW'6–öâbf–çFW'&WFW#ÓÓ×6W76–öã°¢vVæW&F–öä7F—fS×G'VS°¢6öç7B7F'FVC×W&f÷&Öæ6Rææ÷r‚“°¢G'—°¢6öç7B&W×'6T§6öâ‡F"æ6öçFVçB“°¢–b‚&WÇÇG—Vöb&Wç&ö×BÓÒw7G&–ærwÇÂçVÖ&W"æ—56fT–çFVvW"‡&WæÖ„æWuFö¶Vç2—ÇÇ&WæÖ„æWuFö¶Vç3ÃÇÇ&WæÖ„æWuFö¶Vç3ã3"—F‡&÷rG—TW'&÷"‚w&WVW7B&WV—&W2&ö×BæBÖ„æWuFö¶Vç2ƒâã3"’r“°¢6öç7BV÷3×&WæV÷5Fö¶Vä–Cóó°¢–b‚çVÖ&W"æ—56fT–çFVvW"†V÷2—ÇÆV÷3ÃÇÆV÷3ãÓ—F‡&÷rG—TW'&÷"‚v–çfÆ–BTõ2”Br“°¢6öç7BFö¶Væ—¦W#×&WV—&UFö¶Væ—¦W"‚“·6W76–öâç7FW3Ó°¢6öç7B–G3×Fö¶Væ—¦W"æVæ6öFR‡&Wç&ö×B“°¢–b‚–G2æÆVæwF‡ÇÆ–G2æÆVæwFƒã#‚—F‡&÷r&ævTW'&÷"‚vvVæW&F–öâ&ö×B×W7B6öçF–ââã#‚Fö¶Vç2r“°¢6W76–öâæWfÂ‡G&ç6ÆFTæ–6R‚vÇ’†FV6öFW%²&6ÆV"%ÒÅ¶çVÆÅÒ’r’“°¢6öç7B&W7VÇCÖv—BvVæW&FUFö¶Vå6WVVæ6R†–G2Ç&WæÖ„æWuFö¶Vç2ÆV÷2Ç°¢æW‡C¦–CÓç¶ÆÆÕ'Vä'VFvWCÓS·G'—·&WGW&â6W76–öâæWfÂ‡G&ç6ÆFTæ–6R‚vÇ’†FV6öFW%²&æW‡B%ÒÅ²r¶–B²uÒ’r’“·Öf–æÆÇ—¶ÆÆÕ'Vä'VFvWCÖçVÆÃ·×ÒÀ¢—47W'&VçC¦7W'&VçBÀ¢öå&öw&W73§Óç6WE7FGW2‡ç†6SÓÓÒw&Vf–ÆÂsòu&Vf–ÆÂr·æ6öç7VÖVB²ròr·çF÷FÃ¢tvVæW&FVBr·ævVæW&FVBæÆVæwF‚²ròr·çF÷FÂ²rFö¶Vç2r’À¢––VÆD6öçG&öÃ¢‚“ÓææWr&öÖ—6R‡&W6öÇfSÓç6WEF–ÖV÷WB‡&W6öÇfRÃ’¢Ò“°¢–b†–çFW'&WFW"Ó×6W76–öâ—&WGW&ã°¢6W76–öâç7FW3Ó°¢6VÆV7DÆ÷vW"‚w&W7VÇG2r“°¢VæD÷WGWB‡F"Ä¥4ôâç7G&–æv–g’‡·FW‡C§Fö¶Væ—¦W"æFV6öFR‡&W7VÇBævVæW&FVBÇG'VR’ÇFö¶Vç3§&W7VÇBævVæW&FVBÇ&V6öã§&W7VÇBç&V6öâÆVÆ6VD×3§W&f÷&Öæ6Rææ÷r‚’×7F'FVGÒÆçVÆÂÃ"’ÆfÇ6R“°¢6WE7FGW2‚tvVæW&F–öâr·&W7VÇBç&V6öâ²r+rr·&W7VÇBævVæW&FVBæÆVæwF‚²rFö¶Vç2r“°¢Ö6F6‚†W'&÷"—¶–b†–çFW'&WFW#ÓÓ×6W76–öâ—·6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶VæD÷WGWB‡F"ÆW'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·6WE7FGW2†W'&÷"æÖW76vR²r+r&W6WB6W76–öâöâFV6öFW"W'&÷"rÇG'VR“·×Ð¢f–æÆÇ—¶vVæW&F–öä7F—fSÖfÇ6S¶ÆÆÕ'Vä'VFvWCÖçVÆÃ·&VæFW$FVf–æ—F–öç2‚“·Ð§Ð¦7F–öâ‚vvVæW&FR×FW‡BrÂ‚“ÓævVæW&FUFW‡B‚’“°¦7F–öâ‚w7F÷ÖvVæW&F–öârÂ‚“Óç¶vVæW&F–öåfW'6–öâ²³·6WE7FGW2‚u7F÷–ærvVæW&F–öâ&WGvVVâFö¶Vç2r“·Ò“°¦gVæ7F–öâ6†ö÷6Tf–ÆR†ÖöFR—°¢VæF–ætf–ÆTÖöFSÖÖöFS·VæF–ætf–ÆUF#ÖÖöFSÓÓÒvFFsò†7F—fSòæ¶–æCÓÓÒvFFsö7F—fS¦çVÆÂ“¦7F—fS°¢f–ÆT–çWBæ6Æ–6²‚“°§Ð¦7F–öâ‚v÷VârÂ‚“Óæ6†ö÷6Tf–ÆR‚v7F—fRr’“°¦7F–öâ‚w6fRrÂ‚“Óç6fT7F—fR‚’“°¦7F–öâ‚v÷VâÖFFrÂ‚“Óæ6†ö÷6Tf–ÆR‚vFFr’“°¦gVæ7F–öâ6†ö÷6UvV–v‡G2†ÖöFR—·vV–v‡Df–ÆTÖöFSÖÖöFS¶'”–B‚wvV–v‡G2Ö–çWBr’æ6Æ–6²‚“·Ð¦7F–öâ‚v÷Vâ×vV–v‡G2rÂ‚“Óæ6†ö÷6UvV–v‡G2‚vVvW"r’“°¦7F–öâ‚v÷Vâ×7G&VÒ×vV–v‡G2rÂ‚“Óæ6†ö÷6UvV–v‡G2‚w7G&VÒr’“°¦7F–öâ‚v÷Vâ×Fö¶Væ—¦W"rÂ‚“Óæ'”–B‚wFö¶Væ—¦W"Ö–çWBr’æ6Æ–6²‚’“°¦7F–öâ‚v6Æ÷6R×Fö¶Væ—¦W"rÂ‚“Óç·Fö¶Væ—¦W%fW'6–öâ²³¶Æö6ÅFö¶Væ—¦W#ÖçVÆÃ·6WE7FGW2‚uFö¶Væ—¦W"6Æ÷6VBr“·Ò“°¦'”–B‚wFö¶Væ—¦W"Ö–çWBr’æFDWfVçDÆ—7FVæW"‚v6†ævRrÆ7–æ2‚“Óç°¢6öç7B–çWCÖ'”–B‚wFö¶Væ—¦W"Ö–çWBr’Æf–ÆSÖ–çWBæf–ÆW3òå³Ó¶–çWBçfÇVSÒrs¶–b‚f–ÆR—&WGW&ã°¢6öç7BfW'6–öãÒ²·Fö¶Væ—¦W%fW'6–öã°¢G'—°¢–b†f–ÆRç6—¦SãB£#B£#B—F‡&÷r&ævTW'&÷"‚wFö¶Væ—¦W"f–ÆRÆ–Ö—BBÖ”"r“°¢6öç7BFö3×'6T§6öâ†v—Bf–ÆRçFW‡B‚’“°¢–b‡fW'6–öâÓ×Fö¶Væ—¦W%fW'6–öâ—&WGW&ã°¢6öç7B6æF–FFSÖ7&VFT'—FT%R†Fö2Ç¶6†&vS¦ãÓç¶–b†–çFW'&WFW"ç7FW2¶ãæ–çFW'&WFW"æÖ…7FW2—¶–çFW'&WFW"ç7FW3Ö–çFW'&WFW"æÖ…7FW3¶–çFW'&WFW"çF–6²ƒ“·Ö–çFW'&WFW"ç7FW2³Öã·×Ò“°¢Æö6ÅFö¶Væ—¦W#Ö6æF–FFS·6WE7FGW2†f–ÆRææÖR²rÆöFVB+rr¶6æF–FFRæ–æfò‚’çfö6%6—¦R²rFö¶Vç2r“°¢Ö6F6‚†W'&÷"—¶–b‡fW'6–öãÓÓ×Fö¶Væ—¦W%fW'6–öâ—6WE7FGW2†W'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·Ð§Ò“°¦7F–öâ‚v6Æ÷6R×vV–v‡G2rÂ‚“Óç·vV–v‡DÆöEfW'6–öâ²³¶ÆöFVEvV–v‡G3ÖçVÆÃ·7G&VÖVEvV–v‡G3ÖçVÆÃ¶F—66&E&W&VB‚“·6WE7FGW2‚tÖöFVÂvV–v‡G26Æ÷6VBr“·Ò“°¦7F–öâ‚vF—66&B×vV–v‡G2rÂ‚“Óç·vV–v‡DÆöEfW'6–öâ²³¶F—66&E&W&VB‚“·6WE7FGW2‚u&W&VBvV–v‡G2F—66&FVBr“·Ò“°¦'”–B‚wvV–v‡G2Ö–çWBr’æFDWfVçDÆ—7FVæW"‚v6†ævRrÆ7–æ2‚“Óç°¢6öç7B–çWCÖ'”–B‚wvV–v‡G2Ö–çWBr’Æf–ÆSÖ–çWBæf–ÆW3òå³ÒÆÖöFS×vV–v‡Df–ÆTÖöFS°¢–çWBçfÇVSÒrs¶–b‚f–ÆR—&WGW&ã°¢6öç7BfW'6–öãÒ²·vV–v‡DÆöEfW'6–öã°¢G'—°¢–b†ÖöFSÓÓÒvVvW"rbff–ÆRç6—¦Sã#‚£#B£#B—F‡&÷r&ævTW'&÷"‚vÆö6ÂVvW"6fWFVç6÷'2f–ÆRW†6VVG2#‚Ö”"r“°¢6öç7B&6†—fSÖÖöFSÓÓÒw7G&VÒsöv—B÷Vå6fUFVç6÷$&Æö"†f–ÆRÇ'6T§6öâ“¦÷Vå6fUFVç6÷'2†v—Bf–ÆRæ'&”'VffW"‚’Ç'6T§6öâ“°¢–b‡fW'6–öâÓ×vV–v‡DÆöEfW'6–öâ—&WGW&ã°¢F—66&E&W&VB‚“¶ÆöFVEvV–v‡G3ÖÖöFSÓÓÒvVvW"sö&6†—fS¦çVÆÃ·7G&VÖVEvV–v‡G3ÖÖöFSÓÓÒw7G&VÒsö&6†—fS¦çVÆÃ°¢6WE7FGW2†f–ÆRææÖR²r÷VæVB+rr¶&6†—fRæ–æfò‚’çFVç6÷'2æÆVæwF‚²rFVç6÷'2+rr¶ÖöFR“°¢Ö6F6‚†W'&÷"—¶–b‡fW'6–öãÓÓ×vV–v‡DÆöEfW'6–öâ—6WE7FGW2†W'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·Ð§Ò“°¦7F–öâ‚w&W&R×vV–v‡G2rÆ7–æ2‚“Óç°¢–b‡&W&–æuvV–v‡G7ÇÆvVæW&F–öä7F—fR—·6WE7FGW2‚tæ÷F†W"ÖöFVÂ÷W&F–öâ—27F—fRrÇG'VR“·&WGW&ã·Ð¢–b‚7G&VÖVEvV–v‡G7ÇÆ7F—fSòæ¶–æBÓÒvFFr—·6WE7FGW2‚t÷Vâ7G&VÖVBvV–v‡G2æB6VÆV7B¥4ôâÖFFÖæ–fW7BF"rÇG'VR“·&WGW&ã·Ð¢6öç7BfW'6–öãÒ²·vV–v‡DÆöEfW'6–öâÇ6÷W&6S×7G&VÖVEvV–v‡G3¶ÆWB&VÖ–æ–æsÓS°¢&W&–æuvV–v‡G3×G'VS°¢G'—°¢6öç7BÖæ–fW7C×'6T§6öâ†7F—fRæ6öçFVçB“°¢6öç7BæW‡CÖv—B7FvU6fUFVç6÷%vV–v‡G2‡6÷W&6RÆÖæ–fW7BÇFVç6÷$&VæÇ°¢—47W'&VçC¢‚“ÓçfW'6–öãÓÓ×vV–v‡DÆöEfW'6–öâbg6÷W&6SÓÓ×7G&VÖVEvV–v‡G2À¢–×÷'DöæS¦fãÓç·vV–v‡D–×÷'D'VFvWC×&VÖ–æ–æs·G'—·&WGW&âfâ‚“·Öf–æÆÇ—·&VÖ–æ–æs×vV–v‡D–×÷'D'VFvWC·vV–v‡D–×÷'D'VFvWCÖçVÆÃ·×ÒÀ¢öå&öw&W73¢†’ÆâÆæÖR“Óç6WE7FGW2‚u&W&–ærvV–v‡G2r¶’²ròr¶â²r+rr¶æÖR¢Ò“°¢–b‡fW'6–öâÓ×vV–v‡DÆöEfW'6–öâ—¶f÷"†6öç7B‚öbæW‡BçfÇVW2‚’––b‡FVç6÷$&Vææ—4†æFÆR†‚’—FVç6÷$&Væç&VÆV6R†‚“·&WGW&ã·Ð¢F—66&E&W&VB‚“·&W&VEvV–v‡G3ÖæW‡C·6WE7FGW2†æW‡Bç6—¦R²rvV–v‡G2&W&VB+rF¶WvV–v‡Dv6Ò†æÖR’r“°¢Ö6F6‚†W'&÷"—¶–b‡fW'6–öãÓÓ×vV–v‡DÆöEfW'6–öâ—6WE7FGW2†W'&÷"ææÖR²s¢r¶W'&÷"æÖW76vRÇG'VR“·Ð¢f–æÆÇ—·&W&–æuvV–v‡G3ÖfÇ6S·Ð§Ò“°¦7F–öâ‚w6fRÖFFrÂ‚“Óç6fT7F—fR†7F—fSòæ¶–æCÓÓÒvFFsö7F—fS¥²ââç&V6Væ7•Òæf–æB‡CÓçBæ¶–æCÓÓÒvFFrbgF'2æ–æ6ÇVFW2‡B’“ó÷F'2æf–æB‡CÓçBæ¶–æCÓÓÒvFFr’’“°¦'”–B‚v6ÆV"Ö÷WGWBr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÆ6ÆV$÷WGWB“°¦f–ÆT–çWBæFDWfVçDÆ—7FVæW"‚v6†ævRrÆ÷Väf–ÆR“°¦'”–B‚vW†V7WF–öâÖ&6¶VæBr’æFDWfVçDÆ—7FVæW"‚v6†ævRrÂ‚“Óç¶W†V7WF–öä&6¶VæCÖ'”–B‚vW†V7WF–öâÖ&6¶VæBr’çfÇVS·6WE7FGW2‚t&6¶VæC¢r¶W†V7WF–öä&6¶VæB“·Ò“°¦7F–öâ‚w&W6WBrÂ‚“Óç°¢f÷"†6öç7BF"öbF'2––b‡F"æ¶–æCÓÓÒvÆÆÒr–F—7÷6TÆÆÒ‡F"“¶VÇ6R–b‡F"æ¶–æCÓÓÒvvVçBr—F"ævVçCòæ6öçG&öÆÆW#òæ&÷'B‚“¶VÇ6RF"çf–WsòæF—7÷6Tòâ‚“°¢6Æ÷6TwR‚“¶vVæW&F–öåfW'6–öâ²³·Fö¶Væ—¦W%fW'6–öâ²³¶Æö6ÅFö¶Væ—¦W#ÖçVÆÃ·vV–v‡DÆöEfW'6–öâ²³¶ÆöFVEvV–v‡G3ÖçVÆÃ·7G&VÖVEvV–v‡G3ÖçVÆÃ¶F—66&E&W&VB‚“·FVç6÷$&Væç&W6WB‚“¶FöÔFFW"æ6ÆV"‚“·&Wf–WuF"æFöÕG&VS×·Fs¢vF—brÆGG'3§·ÒÆ6†–ÆG&Vã¥µ×Ó¶–b‡&Wf–WuF"çf–Wr—–çDFöÕ&Wf–Wr‡&Wf–WuF"çf–Wrç&Wf–Wu&ö÷BÇ&Wf–WuF"æFöÕG&VRÆWfVçCÓæFöÔFFW"æF—7F6‚‡&Wf–WuF"ÆWfVçB’“·6VÆV7DÆ÷vW"‚w&W7VÇG2r“¶–çFW'&WFW#ÖæWr–çFW'&WFW"‚“·v6Ô÷&–v–æÃÖæWrÖ†–çFW'&WFW"ævÆö&ÂçfÇVW2“¶¤†VD÷&–v–æÃÖçVÆÃ¶¥7FVæ6–Ä÷&–v–æÃÖçVÆÃ¶¤'&”W†V7WF÷#Ö7&VFT¤'&”W†V7WF÷"‡¶Ö–ä6VÆÇ3£cBÆ66†U6—¦S£‡Ò“¶–ç7FÆÄFöÔ&–æF–æw2‚“¶'”–B‚v&6¶VæBÖ–æfòr’çFW‡D6öçFVçCÒtæWr6W76–öâs¶'”–B‚wv6ÒÖ6öFRr’çFW‡D6öçFVçCÒrs°¢&VæFW$FVf–æ—F–öç2‚“¶ÖöGVÆTÆöFW#ÖæWrÖöGVÆTÆöFW"†–çFW'&WFW"Ç¶£¦¤ÖöGVÆU6÷W&6RÂââç7GVF–ôF–ÆV7E6÷W&6W7Ò“¶6ÆV$÷WGWB‚“·6WE7FGW2‚tæWVR–çFW'&WFW"Õ6—G§Værr“°§Ò“°¦gVæ7F–öâ6WDÆ–÷WB‡fÇVR—°¢&WVW7FVDÆ–÷WC×fÇVS°¢f÷"†6öç7B–Böb²vWFòrÂââä'&’æg&öÒ‡¶ÆVæwFƒ£'ÒÂ…òÆ’“Óå7G&–ær†’³’•Ò¢'”–B‚vÆ–÷WBÒr¶–B’ç6WDGG&–'WFR‚v&–×&W76VBrÅ7G&–ær†–CÓÓ×fÇVR’“°¢Æ–÷WEæW2‚“°§Ð¦f÷"†6öç7B–Böb²vWFòrÂââä'&’æg&öÒ‡¶ÆVæwFƒ£'ÒÂ…òÆ’“Óå7G&–ær†’³’•Ò–7F–öâ‚vÆ–÷WBÒr¶–BÂ‚“Óç6WDÆ–÷WB†–B’“°¦gVæ7F–öâ6WEF†VÖR‡F†VÖR—°¢Fö7VÖVçBæFö7VÖVçDVÆVÖVçCòç6WDGG&–'WFR‚vFF×F†VÖRrÇF†VÖR“°¢'”–B‚wF†VÖRÖF&²r’ç6WDGG&–'WFR‚v&–×&W76VBrÅ7G&–ær‡F†VÖSÓÓÒvF&²r’“°¢'”–B‚wF†VÖRÖÆ–v‡Br’ç6WDGG&–'WFR‚v&–×&W76VBrÅ7G&–ær‡F†VÖSÓÓÒvÆ–v‡Br’“°¢G'—¶Æö6Å7F÷&vRç6WD—FVÒ‚vf§6öâ×F†VÖRrÇF†VÖR“·Ö6F6‡·Ð§Ð¦7F–öâ‚wF†VÖRÖF&²rÂ‚“Óç6WEF†VÖR‚vF&²r’“¶7F–öâ‚wF†VÖRÖÆ–v‡BrÂ‚“Óç6WEF†VÖR‚vÆ–v‡Br’“°¦7F–öâ‚w6WGF–æw2Ö÷VârÂ‚“Óç¶'”–B‚w6WGF–æw2×æVÂr’æ†–FFVãÖfÇ6S·Ò“°¦'”–B‚w6WGF–æw2Ö6Æ÷6Rr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç¶'”–B‚w6WGF–æw2×æVÂr’æ†–FFVã×G'VS·Ò“°¦'”–B‚vföçB×6—¦Rr’æFDWfVçDÆ—7FVæW"‚v6†ævRrÂ‚“Óç°¢6öç7B6—¦SÔÖF‚æÖ‚ƒÄÖF‚æÖ–âƒ#BÄçVÖ&W"†'”–B‚vföçB×6—¦Rr’çfÇVR—ÇÃR’“°¢'”–B‚vföçB×6—¦Rr’çfÇVSÕ7G&–ær‡6—¦R“¶Fö7VÖVçBæFö7VÖVçDVÆVÖVçCòç7G–ÆRç6WE&÷W'G’‚rÒÖVF—F÷"ÖföçBrÇ6—¦R²w‚r“°§Ò“°¦'”–B‚vf÷&ÖB×v–GF‚r’æFDWfVçDÆ—7FVæW"‚v6†ævRrÂ‚“Óç°¢f÷&ÖEv–GFƒÔÖF‚æÖ‚ƒCÄÖF‚æÖ–âƒcÄçVÖ&W"†'”–B‚vf÷&ÖB×v–GF‚r’çfÇVR—ÇÃƒ‚’“°¢'”–B‚vf÷&ÖB×v–GF‚r’çfÇVSÕ7G&–ær†f÷&ÖEv–GF‚“°§Ò“°¦'”–B‚w&W6WB×v–GF‡2r’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óç°¢æUvV–v‡G2æ6ÆV"‚“¶Ç•æUv–GF‡2‚“°§Ò“°¦ÆWB–æ—F–ÅF†VÖSÒvF&²s·G'—¶–b†Æö6Å7F÷&vRævWD—FVÒ‚vf§6öâ×F†VÖRr“ÓÓÒvÆ–v‡Br––æ—F–ÅF†VÖSÒvÆ–v‡Bs·Ö6F6‡·Ð§6WEF†VÖR†–æ—F–ÅF†VÖR“°¦'”–B‚w6WGF–æw2×æVÂr’æ†–FFVã×G'VS°¦gVæ7F–öâ6Æ÷6TÖVçR†6öçFVçBÂ'WGFöâ’°¢6öçFVçBæ†–FFVâÒG'VS°¢'WGFöâç6WDGG&–'WFR‚v&–ÖW‡æFVBrÂvfÇ6Rr“°§Ð ¦gVæ7F–öâ6Æ÷6TÆÄÖVçW2‚—°¢f÷"†6öç7B¶6öçFVçBÆ'WGFöåÒöb²ââç&ö÷DÖVçW2Âââæ†VÇÖVçW5Ò–6Æ÷6TÖVçR†6öçFVçBÆ'WGFöâ“°§Ð¦gVæ7F–öâFövvÆTÖVçR†6öçFVçBÆ'WGFöâ—°¢6öç7B÷Væ–æsÖ6öçFVçBæ†–FFVã°¢–b††VÇÖVçW2ç6öÖR‚…¶5Ò“Óæ3ÓÓÖ6öçFVçB’—°¢f÷"†6öç7B¶2Æ%Òöb†VÇÖVçW2–6Æ÷6TÖVçR†2Æ"“°¢6öç7B&VçCÖ6öçFVçCÓÓÖ'”–B‚v6ö×WFRÖÖVçRÖ6öçFVçBr“òvÖ—62s¢v†VÇs°¢–b…²v6öFRÖÖVçRÖ6öçFVçBrÂw6†VÆÂÖÖVçRÖ6öçFVçBrÂwGWF÷&–ÂÖÖVçRÖ6öçFVçBuÒç6öÖR†–CÓæ6öçFVçCÓÓÖ'”–B†–B’’—¶'”–B‚vW†×ÆW2ÖÖVçRÖ6öçFVçBr’æ†–FFVãÖfÇ6S¶'”–B‚vW†×ÆW2ÖÖVçRÖ'WGFöâr’ç6WDGG&–'WFR‚v&–ÖW‡æFVBrÂwG'VRr“·Ð¢'”–B‡&VçB²rÖÖVçRÖ6öçFVçBr’æ†–FFVãÖfÇ6S°¢'”–B‡&VçB²rÖÖVçRÖ'WGFöâr’ç6WDGG&–'WFR‚v&–ÖW‡æFVBrÂwG'VRr“°¢ÖVÇ6W°¢6Æ÷6TÆÄÖVçW2‚“°¢–b†÷Væ–ær—°¢6öç7B&V7CÖ'WGFöâævWD&÷VæF–æt6Æ–VçE&V7B‚“°¢6öçFVçBç7G–ÆRç6WE&÷W'G’‚rÒÖÖVçR×‚rÄÖF‚æÖ‚ƒ‚ÄÖF‚æÖ–â‡&V7BæÆVgCóó‚Â‡G—Vöb–ææW%v–GFƒÓÓÒvçVÖ&W"sö–ææW%v–GFƒ£’Ó##’’²w‚r“°¢Ð¢Ð¢6öçFVçBæ†–FFVãÒ÷Væ–æs¶'WGFöâç6WDGG&–'WFR‚v&–ÖW‡æFVBrÅ7G&–ær†÷Væ–ær’“°§Ð¦f÷"†6öç7B¶6öçFVçBÆ'WGFöåÒöb&ö÷DÖVçW2—°¢6Æ÷6TÖVçR†6öçFVçBÆ'WGFöâ“°¢–b†'WGFöâÓÖæWtÖVçT'WGFöâ–'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“ÓçFövvÆTÖVçR†6öçFVçBÆ'WGFöâ’“°§Ð ¦gVæ7F–öâ6†÷uGWF÷&–Â†—FVÒ’°¢6öç7B–æFW‚ÒGWF÷&–Å7FW2æf–æD–æFW‚‡7FWÓâ7FWæ–BÓÓÒ—FVÒæ–B“°¢–b†–æFW‚Â’&WGW&ã°¢GWF÷&–Ä–æFW‚Ò–æFWƒ°¢6öç7B7W'&VçBÒGWF÷&–Å7FW5¶–æFW…Ó°¢GWF÷&–ÅF—FÆRçFW‡D6öçFVçBÒ7W'&VçBçF—FÆS°¢GWF÷&–Å&öw&W72çFW‡D6öçFVçBÒ66‡&—GBG¶–æFW‚²ÒföâG·GWF÷&–Å7FW2æÆVæwF‡Ö°¢GWF÷&–Ä&öG’æ–ææW$…DÔÂÒGWF÷&–ÄÖ&·W†7W'&VçBæÖ&¶F÷vâ“°¢'”–B‚wGWF÷&–Â×&Wbr’æF—6&ÆVBÒ–æFW‚ÓÓÒ°¢'”–B‚wGWF÷&–ÂÖæW‡Br’æF—6&ÆVBÒ–æFW‚ÓÓÒGWF÷&–Å7FW2æÆVæwF‚Ò°¢GWF÷&–ÅæVÂæ†–FFVâÒfÇ6S°¢6Æ÷6TÖVçR‡GWF÷&–ÄÖVçT6öçFVçBÂGWF÷&–ÄÖVçT'WGFöâ“°§Ð ¦gVæ7F–öâÆöDFVÖôFF‡&W6WB’°¢–b‚&W6WB’&WGW&ã°¢6öç7BFFÒF'2æf–æB‡F"ÓâF"æ&–æF–ærÓÓÒtFFr’óòFEF"‚vFFr“°¢FFæ&–æF–ærÒtFFs°¢FFæÆ&VÂÒ&W6WBÓÓÒvg&VBròtg&VB+rFFVâr¢u&VfW&Vç¦Vâ+rFFVâs°¢FFæf–ÆVæÖRÒ&W6WBÓÓÒvg&VBròvg&VBæ§6öâr¢vw&…÷&Vg2æ§6öâs°¢FFæ6öçFVçBÒf÷&ÖDW†×ÆR‡&W6WBÓÓÒvg&VBròg&VDFF¢&Vg4FF“°¢FFæF—'G’ÒG'VS°¢7F—fFUF"†FF“°§Ð ¦gVæ7F–öâÆöDÆW76öâ†—FVÒ’°¢–b†—FVÒææ–6U6÷W&6RÓÒVæFVf–æVB’°¢6öç7BF"Ò7F—fSòæ¶–æBÓÓÒv6öFRrbb7F—fRæÆæwVvRÓÓÒvæ–6Rrò7F—fR¢FEF"‚v6öFRrÂfÇ6RÂvæ–6Rr“°¢–b†—FVÒææ–6TFF’°¢6öç7BFFÒF'2æf–æB‡BÓâBæ&–æF–ærÓÓÒtFFr’óòFEF"‚vFFr“°¢FFæ6öçFVçBÒf÷&ÖDf§6öâ†—FVÒææ–6TFF“²FFæF—'G’ÒG'VS²7F—fFUF"†FF“°¢Ð¢F"æ6öçFVçBÒ—FVÒææ–6U6÷W&6S²F"æÖöGVÆRÒçVÆÃ²F"æF—'G’ÒG'VS°¢7F—fFUF"‡F"“²6Æ÷6TÖVçR†6öFTÖVçT6öçFVçBÂ6öFTÖVçT'WGFöâ“°¢6WE7FGW2†—FVÒçF—FÆR²rvVÆFVâr²†—FVÒææ–6TFFòr+rFFW'6WG§Br¢rr’“°¢&WGW&ã°¢Ð¢6öç7B6öFRÒ7F—fSòæ¶–æBÓÓÒv6öFRrò7F—fR¢F'2æf–æB‡F#ÓçF"æ¶–æCÓÓÒv6öFRr’óòFEF"‚v6öFRr“°¢ÆöDFVÖôFF†—FVÒæFF“°¢6öFRæ6öçFVçBÒ6öFRæÆæwVvRÓÓÒvæ–6Rrò6÷&UFôæ–6R†ÆW76öå6÷W&6R†—FVÒ’’¢f÷&ÖDW†×ÆR†ÆW76öå6÷W&6R†—FVÒ’“°¢6öFRæÖöGVÆRÒ—FVÒæÖöGVÆRóòçVÆÃ°¢6öFRæF—'G’ÒG'VS°¢7F—fFUF"†6öFR“°¢6Æ÷6TÖVçR†6öFTÖVçT6öçFVçBÂ6öFTÖVçT'WGFöâ“°¢6WE7FGW2†—FVÒçF—FÆR²rvVÆFVâr²†—FVÒæFFòr+rFFW'6WG§Br¢rr’“°§Ð ¦gVæ7F–öâÆöE6æ—WB†—FVÒ’°¢6öç7B6†VÆÂÒFEF"‚v6öFRrÆfÇ6RÆ7F—fSòæÆæwVvRóòv§6öâr“°¢ÆöDFVÖôFF†—FVÒæFF“°¢6†VÆÂæ6öçFVçBÒ6†VÆÂæÆæwVvRÓÓÒvæ–6Rrò6÷&UFôæ–6R†—FVÒç6÷W&6R’¢f÷&ÖDW†×ÆR†—FVÒç6÷W&6R“°¢6†VÆÂæF—'G’ÒG'VS°¢7F—fFUF"‡6†VÆÂ“°¢6Æ÷6TÖVçR‡6†VÆÄÖVçT6öçFVçBÂ6†VÆÄÖVçT'WGFöâ“°¢6WE7FGW2†—FVÒçF—FÆR²r–âFVâVF—F÷"V–ævVl;ÆwBr²†—FVÒæFFòr+rFFW'6WG§Br¢rr’“°¢6†VÆÂçf–Wrç6÷W&6Ræfö7W3òâ‚“°§Ð ¦gVæ7F–öâf–ÆÄÖVçR†6öçFVçBÂw&÷W2Â—FV×4¶W’Âöä6†ö÷6R’°¢6öçFVçBç&WÆ6T6†–ÆG&Vâ‚“°¢6öçFVçBæ†–FFVâÒG'VS°¢f÷"†6öç7Bw&÷Wöbw&÷W2’°¢6öç7B6V7F–öâÒFö7VÖVçBæ7&VFTVÆVÖVçB‚vFWF–Ç2r“°¢6öç7B†VF–ærÒFö7VÖVçBæ7&VFTVÆVÖVçB‚w7VÖÖ'’r“°¢†VF–ærçFW‡D6öçFVçBÒw&÷WçF—FÆS°¢6V7F–öâæVæB††VF–ær“°¢f÷"†6öç7B—FVÒöbw&÷W¶—FV×4¶W•Ò’°¢6öç7B'WGFöâÒFö7VÖVçBæ7&VFTVÆVÖVçB‚v'WGFöâr“°¢'WGFöâçG—RÒv'WGFöâs°¢'WGFöâçFW‡D6öçFVçBÒ—FVÒçF—FÆS°¢'WGFöâçF—FÆRÒ—FVÒææ÷FRóò—FVÒçF—FÆS°¢'WGFöâæFF6WBæW†×ÆRÒ—FVÒæ–Bóò—FVÒçF—FÆS°¢'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’Óâ¶6Æ÷6TÆÄÖVçW2‚“¶öä6†ö÷6R†—FVÒ“·Ò“°¢6V7F–öâæVæB†'WGFöâ“°¢Ð¢6öçFVçBæVæB‡6V7F–öâ“°¢Ð§Ð ¦6öç7Bæ–6TÆW76öäw&÷W2Òæ–6TW†×ÆW2æÖ†w&÷WÓâ‡·F—FÆS¢vf¦æ–6R+rr¶w&÷WçF—FÆRÀ¢ÆW76öç3¦w&÷Wæ—FV×2æÖ‚†—FVÒÆ’“Óâ‡·F—FÆS¦—FVÒææÖRÆ–C¢væ–6Uòr¶w&÷WçF—FÆR²uòr¶’Ææ–6U6÷W&6S¦—FVÒæ6öFRÆæ–6TFF¦—FVÒæFFÒ’—Ò’“°¦f–ÆÄÖVçR†6öFTÖVçT6öçFVçBÂ²ââç6†÷v66Tw&÷W2Âââææ–6TÆW76öäw&÷W5ÒÂvÆW76öç2rÂÆöDÆW76öâ“°¦gVæ7F–öâ6†÷t†VÇ††æF&öö²ÒfÇ6R’°¢6öç7BF#Ö7F—fSòæ¶–æCÓÓÒvFö72sö7F—fS§F'2æf–æB‡CÓçBæ¶–æCÓÓÒvFö72r“óöÆVæ6…7GVF–ô‚vFö72r“°¢F"æ†æF&öö³Ö†æF&öö³°¢7F—fFUF"‡F"“°¢&VæFW$†VÇ‡F"“°§Ð¦7F–öâ‚vFö72Ö÷VârÂ‚“Óç6†÷t†VÇ†fÇ6R’“°¦7F–öâ‚v†æF&öö²Ö÷VârÂ‚“Óç6†÷t†VÇ‡G'VR’“°¦gVæ7F–öâ6Æ÷6T&÷WB‡&W7F÷&Tfö7W3×G'VR—°¢–b†'”–B‚v&÷WB×æVÂr’æ†–FFVâ—&WGW&ã°¢'”–B‚v&÷WB×æVÂr’æ†–FFVã×G'VS°¢'”–B‚v&÷WBÖ÷Vâr’ç6WDGG&–'WFR‚v&–ÖW‡æFVBrÂvfÇ6Rr“°¢–b‡&W7F÷&Tfö7W2–'”–B‚v†VÇÖÖVçRÖ'WGFöâr’æfö7W3òâ‚“°§Ð¦7F–öâ‚v&÷WBÖ÷VârÂ‚“Óç°¢'”–B‚v&÷WB×æVÂr’æ†–FFVãÖfÇ6S°¢'”–B‚v&÷WBÖ÷Vâr’ç6WDGG&–'WFR‚v&–ÖW‡æFVBrÂwG'VRr“°¢'”–B‚v&÷WBÖ6Æ÷6Rr’æfö7W3òâ‚“°§Ò“°¦'”–B‚v&÷WBÖ6Æ÷6Rr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“Óæ6Æ÷6T&÷WB‚’“°¦f–ÆÄÖVçR‡6†VÆÄÖVçT6öçFVçBÂ6†VÆÄw&÷W2Âw6æ—WG2rÂÆöE6æ—WB“°¦f–ÆÄÖVçR‡GWF÷&–ÄÖVçT6öçFVçBÂGWF÷&–Äw&÷W2Âw7FW2rÂ6†÷uGWF÷&–Â“°¦'”–B‚v6ö×WFRÖÖVçRÖ'WGFöâr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“ÓçFövvÆTÖVçR†'”–B‚v6ö×WFRÖÖVçRÖ6öçFVçBr’Æ'”–B‚v6ö×WFRÖÖVçRÖ'WGFöâr’’“°¦'”–B‚vW†×ÆW2ÖÖVçRÖ'WGFöâr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚“ÓçFövvÆTÖVçR†'”–B‚vW†×ÆW2ÖÖVçRÖ6öçFVçBr’Æ'”–B‚vW†×ÆW2ÖÖVçRÖ'WGFöâr’’“°¦6öFTÖVçT'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’ÓâFövvÆTÖVçR†6öFTÖVçT6öçFVçBÂ6öFTÖVçT'WGFöâ’“°§6†VÆÄÖVçT'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’ÓâFövvÆTÖVçR‡6†VÆÄÖVçT6öçFVçBÂ6†VÆÄÖVçT'WGFöâ’“°§GWF÷&–ÄÖVçT'WGFöâæFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’ÓâFövvÆTÖVçR‡GWF÷&–ÄÖVçT6öçFVçBÂGWF÷&–ÄÖVçT'WGFöâ’“°¦'”–B‚wGWF÷&–ÂÖ6Æ÷6Rr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’Óâ²GWF÷&–ÅæVÂæ†–FFVâÒG'VS²Ò“°¦'”–B‚wGWF÷&–Â×&Wbr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’Óâ6†÷uGWF÷&–Â‡GWF÷&–Å7FW5·GWF÷&–Ä–æFW‚ÒÒ’“°¦'”–B‚wGWF÷&–ÂÖæW‡Br’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’Óâ6†÷uGWF÷&–Â‡GWF÷&–Å7FW5·GWF÷&–Ä–æFW‚²Ò’“°¦'”–B‚wGWF÷&–Â×'Vâr’æFDWfVçDÆ—7FVæW"‚v6Æ–6²rÂ‚’Óâ°¢ÆöDÆW76öâ‡GWF÷&–Å7FW5·GWF÷&–Ä–æFW…ÒæÆW76öâ“°¢GWF÷&–ÅæVÂæ†–FFVâÒG'VS°¢'Vä7F—fR‚“°§Ò“°¦Fö7VÖVçBæFDWfVçDÆ—7FVæW#òâ‚v6Æ–6²rÆWfVçCÓç°¢–b‚WfVçBçF&vWBæ6Æ÷6W7Còâ‚rç6†÷v66RÖÖVçRr’–6Æ÷6TÆÄÖVçW2‚“°§Ò“°¦Fö7VÖVçBæFDWfVçDÆ—7FVæW#òâ‚v¶W–F÷vârÆWfVçCÓç°¢–b†WfVçBæ¶W“ÓÓÒtW66Rr—¶6Æ÷6TÆÄÖVçW2‚“·GWF÷&–ÅæVÂæ†–FFVã×G'VS¶'”–B‚w6WGF–æw2×æVÂr’æ†–FFVã×G'VS¶6Æ÷6T&÷WB‚“·Ð§Ò“°¦–b‡G—Vöb&W6—¦Tö'6W'fW"ÓÒwVæFVf–æVBr–æWr&W6—¦Tö'6W'fW"‚‚“ÓæÆ–÷WEæW2‚’’æö'6W'fR†VF—F÷$w&–B“°¦VÇ6R–b‡G—Vöbv–æF÷rÓÒwVæFVf–æVBr—v–æF÷ræFDWfVçDÆ—7FVæW"‚w&W6—¦RrÆÆ–÷WEæW2“° §6WDÆ–÷WB‚vWFòr“°¦FEF"‚v6öFRrÂG'VR“°¦FEF"‚vFFrÂG'VR“°¦FEF"‚v6öFRrÂfÇ6RÂv§6öâr“°¦7F—fFUF"‡F'5³Ò“°§&VæFW$FVf–æ—F–öç2‚“°§6WE7FGW2‚t&W&V—Br“°¦ÆöEW6W$2‚“°¦6öç7B&WVW7FVD†æF&ööµ'BÒG—VöbU$Å6V&6…&×3ÓÓÒwVæFVf–æVBròçVÆÂ ¢æWrU$Å6V&6…&×2†vÆö&ÅF†—2æÆö6F–öãòç6V&6‚óòrr’ævWB‚v†æF&öö²Ör“°¦–b‡&WVW7FVD†æF&ööµ'Bbbõâƒó¥³Ó•×Ã³ÓuÒ’BòçFW7B‡&WVW7FVD†æF&ööµ'B’—°¢6öç7BVçG'“Ö†æF&öö´2æf–æB†Óå7G&–ær†ç'B“ÓÓ×&WVW7FVD†æF&ööµ'B“°¢–b†VçG'’–ÆVæ6…7GVF–ô†VçG'’æ–B“°§Ð £Â÷67&—Cà£Âö&öG“à£Âö‡FÖÃà 