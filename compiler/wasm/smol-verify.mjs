// SPDX-License-Identifier: GPL-3.0-only
// Node-only, offline verification of a local checkpoint. No native Transformer.
import assert from 'node:assert/strict';
import {readFileSync,openAsBlob,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Interpreter,parseJson} from '../../js/fjson.mjs';
import {translateNice} from '../../studio/fjnice.mjs';
import {createTensorArena,createByteBPE,openSafeTensorBlob,stageSafeTensorWeights,smol135Plan,inspectLogits,makeLayerObservation} from './tensor.mjs';
const [dirArg,referenceArg,mode='native',outArg]=process.argv.slice(2);
if(!dirArg||!referenceArg||!outArg||!['native','Q8','Q4'].includes(mode))throw Error('usage: node smol-verify.mjs MODEL_DIR REFERENCE_JSON native|Q8|Q4 OUTPUT_JSON');
const dir=resolve(dirArg),reference=parseJson(readFileSync(referenceArg,'utf8'));
const cfg=parseJson(readFileSync(join(dir,'config.json'),'utf8'));
const tokenizer=createByteBPE(parseJson(readFileSync(join(dir,'tokenizer.json'),'utf8')));
for(const sample of reference.tokenizerCases){
 assert.deepEqual(tokenizer.encode(sample.text),sample.ids,'tokenizer mismatch: '+JSON.stringify(sample.text));
 assert.equal(tokenizer.decode(sample.ids,false),sample.decoded,'decoder mismatch');
}
const ids=tokenizer.encode(reference.prompt);
assert.deepEqual(ids,reference.promptIds);
const capacity=ids.length+reference.newTokens;
if(capacity<1||capacity>64)throw Error('verification context limit');
const archive=await openSafeTensorBlob(await openAsBlob(join(dir,'model.safetensors')),parseJson);
const manifest=smol135Plan(cfg,archive.info(),mode==='Q8'?8:4).map(e=>mode==='native'&&e.mode==='Q4'?{...e,mode:'native'}:e);
if(process.env.FJSON_EMBEDDING==='F32')manifest[0].mode='F32';
let budget=1500000000;
const ar=createTensorArena({maxBytes:(mode==='native'?512:256)*1024*1024,largeHostArena:mode==='native',maxHandles:1024,charge:n=>{
 if(!Number.isSafeInteger(n)||n<0||n>budget)throw RangeError('verification work budget');budget-=n;
}});
const started=performance.now();
try{
 const staged=await stageSafeTensorWeights(archive,manifest,ar,{onProgress:(i,n)=>{if(i%50===0||i===n)console.log('weights',i,n);}});
 const weights=manifest.map(e=>staged.get(e.name));
 const weightBytes=ar.stats().usedBytes,loadMs=performance.now()-started;
 const vm=new Interpreter({maxSteps:1000000,maxDepth:500});
 const bindings={
  embedding:[2,ar.embedding],rmsnorm:[2,ar.rmsNorm],mul:[2,(a,b)=>ar.binary(a,b,'mul')],add:[2,(a,b)=>ar.binary(a,b,'add')],
  mixedmatmul:[2,ar.compiledMixedMatmul],splitheads:[2,ar.splitHeads],mergeheads:[1,ar.mergeHeads],rope:[3,ar.rope],swiglu:[2,ar.swiGLU],
  kvcreate32:[2,(s,d)=>ar.kvCreate(s,d,'F32')],kvappend:[3,ar.kvAppend],kvattention:[2,ar.kvAttention],kvposition:[1,ar.cachePosition],kvclear:[1,ar.kvClear],kvfree:[1,ar.kvFree],
  tiedlogits:[2,ar.tiedLogits],lastargmax:[1,ar.lastArgmax],free:[1,ar.release],json:[1,ar.json]
 };
 for(const [name,[arity,fn]] of Object.entries(bindings))vm.registerStudioNative('@'+name+'@wasm',arity,fn);
 vm.registerStudioNative('@fixture@wasm',0,()=>weights);
 let trace=false,observations=[];
 vm.registerStudioNative('@probe@wasm',6,(i,a,b,g,e,eps)=>{if(trace)observations.push(makeLayerObservation(ar,i,a,b,g,e,eps,ar.takeAttentionTrace(),i===0||i===14||i===29));return null;});
 budget=1500000000;
 vm.eval(translateNice(readFileSync(new URL('./llama-decoder.fjnice',import.meta.url),'utf8')));
 vm.eval(translateNice('decoder := makeDecoder(fixture@wasm(),'+JSON.stringify(cfg)+','+capacity+')'));
 const next=id=>{
   budget=trace?2100000000:1500000000;
   const start=performance.now();
   const row=vm.eval(translateNice('let({h:=apply(decoder["'+(trace?'stepProbe':'step')+'"],['+id+(trace?',probe@wasm':'')+']),v:=json@wasm(h),f:=free@wasm(h)},v)'))[0];
   assert.equal(row.length,cfg.vocab_size);assert(row.every(Number.isFinite));
   return {row,ms:performance.now()-start};
 };
 let last;const prefillMs=[];
 for(const id of ids){last=next(id);prefillMs.push(last.ms);}
 // Separate traced replay of the same prompt; do not contaminate baseline timings.
 vm.eval(translateNice('apply(decoder["clear"],[null])'));
 let traced;for(let i=0;i<ids.length;i++){trace=i===ids.length-1;ar.setAttentionTrace(trace);traced=next(ids[i]);}
 trace=false;ar.setAttentionTrace(false);
 assert.deepEqual(traced.row,last.row);assert.equal(observations.length,cfg.num_hidden_layers);
 assert.equal(observations.at(-1).lens.topId,last.row.indexOf(Math.max(...last.row)));
 assert(observations.every(l=>l.attention?.length===cfg.num_attention_heads));
 const logits=last.row,ref=reference.logits;
 assert.equal(ref.length,logits.length);assert(ref.every(Number.isFinite));
 let max=0,abs=0,sq=0,dot=0,nx=0,ny=0;
 for(let i=0;i<ref.length;i++){const a=logits[i],b=ref[i],d=Math.abs(a-b);max=Math.max(max,d);abs+=d;sq+=d*d;dot+=a*b;nx+=a*a;ny+=b*b;}
 const top5=a=>a.map((v,id)=>({id,v})).sort((x,y)=>y.v-x.v||x.id-y.id).slice(0,5).map(x=>x.id);
 const predicted=top5(logits),expected=top5(ref),generated=[],decodeMs=[];
 const argmax=row=>{let best=0;for(let i=1;i<row.length;i++)if(row[i]>row[best])best=i;return best;};
 let id=argmax(logits);
 for(let i=0;i<reference.newTokens;i++){generated.push(id);if(id===cfg.eos_token_id||i+1===reference.newTokens)break;const x=next(id);decodeMs.push(x.ms);id=argmax(x.row);}
 const inspector=inspectLogits(logits,{temperature:0});
 assert.equal(inspector.selected,generated[0]);assert(inspector.modelEntropyBits>=0&&inspector.modelEntropyBits<=Math.log2(cfg.vocab_size)+1e-10);
 const result={mode,inspector,layerObservations:observations,embeddingDtype:ar.dtype(weights[0]),revision:reference.revision,prompt:reference.prompt,promptIds:ids,weightBytes,loadMs,prefillMs,decodeMs,maxAbsError:max,meanAbsError:abs/ref.length,rmse:Math.sqrt(sq/ref.length),cosine:dot/Math.sqrt(nx*ny),top5:predicted,referenceTop5:expected,generated,referenceGenerated:reference.generated,continuation:tokenizer.decode(generated,true),referenceContinuation:reference.continuation,logits};
 vm.eval(translateNice('apply(decoder["close"],[null])'));
 assert.equal(ar.stats().usedBytes,0);assert.equal(ar.stats().handles,0);
 writeFileSync(outArg,JSON.stringify(result,null,2));
 console.log(JSON.stringify({...result,logits:undefined,layerObservations:undefined,layerSummary:observations.map(l=>({layer:l.layer,outputRms:l.outputRms,meanAttentionEntropy:l.attention.reduce((s,h)=>s+h.entropyBits,0)/l.attention.length,lens:l.lens?.topId}))}));
 // Native BF16 checkpoint values are exactly representable in FP32.
 // Report quantized accuracy without requiring the same generated sequence.
 if(mode==='native'){
   assert(result.maxAbsError<0.05,'native max logit error');
   assert(result.cosine>0.99999,'native cosine similarity');
   assert.equal(predicted[0],expected[0],'native greedy first token');
 }
}finally{ar.reset();}
