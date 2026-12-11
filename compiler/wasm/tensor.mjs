// SPDX-License-Identifier: GPL-3.0-only
import {compileMatrixMultiply,compileMixedMatrix} from './matrix.mjs';
import {compileWasm,compileTensorReduction} from './compiler.mjs';
// Restricted safetensors reader. The strict JSON parser is supplied by the host.
function decodeHalf(bits,dtype){
 const sign=bits&32768?-1:1;
 if(dtype==='BF16'){
   const exp=(bits>>>7)&255,f=bits&127;
   return exp===255?(f?NaN:sign*Infinity):exp===0?sign*f*2**-133:sign*(1+f/128)*2**(exp-127);
 }
 const exp=(bits>>>10)&31,f=bits&1023;
 return exp===31?(f?NaN:sign*Infinity):exp===0?sign*f*2**-24:sign*(1+f/1024)*2**(exp-15);
}
function safeTensorIndex(header,start,fileBytes,parse){
 if(!header.startsWith('{'))throw TypeError('safetensors header must be a JSON object');
 // Bound nesting before invoking the recursive strict JSON parser.
 let depth=0,quoted=false,escaped=false;
 for(const ch of header){
   if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;}
   else if(ch==='"')quoted=true;
   else if(ch==='{'||ch==='['){if(++depth>8)throw RangeError('safetensors header nesting limit');}
   else if(ch==='}'||ch===']')depth--;
 }
 const root=parse(header),record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 if(!record(root))throw TypeError('invalid safetensors header');
 const sizes=new Map([['F64',8],['F32',4],['F16',2],['BF16',2],['I8',1],['U8',1]]);
 const entries=new Map(),ranges=[],payload=fileBytes-start;
 const meta=Object.create(null);
 for(const [name,e] of Object.entries(root)){
   if(name==='__metadata__'){
     if(!record(e)||Object.values(e).some(v=>typeof v!=='string'))throw TypeError('invalid safetensors metadata');
     for(const [k,v] of Object.entries(e))meta[k]=v;
     continue;
   }
   if(entries.size>=20000||!name||name.length>1024||!record(e)||!sizes.has(e.dtype))throw TypeError('unsupported safetensors dtype or tensor entry');
   const {dtype,shape,data_offsets:offsets}=e,bytes=sizes.get(dtype);
   if(!Array.isArray(shape)||shape.length>8||!shape.every(d=>Number.isSafeInteger(d)&&d>=0)||!Array.isArray(offsets)||offsets.length!==2||!offsets.every(x=>Number.isSafeInteger(x)&&x>=0))throw TypeError('invalid safetensors tensor shape or offsets');
   let count=1n;for(const d of shape)count*=BigInt(d);
   const [lo,hi]=offsets;
   if(hi<lo||hi>payload||count*BigInt(bytes)!==BigInt(hi-lo))throw RangeError('safetensors tensor byte size mismatch');
   entries.set(name,{dtype,shape:shape.slice(),lo,hi,bytes,count:Number(count)});ranges.push([lo,hi]);
 }
 ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let end=0;for(const [lo,hi] of ranges){if(lo!==end)throw RangeError('safetensors overlapping or unindexed data');end=hi;}
 if(end!==payload)throw RangeError('safetensors trailing unindexed data');
 const lookup=name=>{const e=entries.get(name);if(!e)throw TypeError('unknown safetensors tensor');return e;};
 return {lookup,info:()=>({fileBytes,metadata:Object.fromEntries(Object.entries(meta)),tensors:Array.from(entries,([name,e])=>({name,dtype:e.dtype,shape:e.shape.slice(),bytes:e.hi-e.lo}))})};
}
function safeTensorHeaderLength(data,fileBytes,maxHeaderBytes){
 const n=data.getBigUint64(0,true);
 if(n<2n||n>BigInt(maxHeaderBytes)||n>BigInt(fileBytes-8))throw RangeError('invalid safetensors header length');
 return Number(n);
}
function safeTensorLoad(arena,e,data,base,mode,transpose){
 if(!e.shape.length||e.shape.includes(0))throw TypeError('arena requires nonempty positive-rank tensors');
 if(typeof transpose!=='boolean'||(transpose&&e.shape.length!==2))throw TypeError('weight transpose requires rank two');
 const shape=transpose?[e.shape[1],e.shape[0]]:e.shape;
 const index=i=>transpose?(i%e.shape[0])*e.shape[1]+Math.floor(i/e.shape[0]):i;
 const position=i=>base+index(i)*e.bytes;
 const read=i=>{
   const p=position(i);
   switch(e.dtype){
     case 'F64':return data.getFloat64(p,true);
     case 'F32':return data.getFloat32(p,true);
     case 'I8':return data.getInt8(p);
     case 'U8':return data.getUint8(p);
     case 'F16':case 'BF16':return decodeHalf(data.getUint16(p,true),e.dtype);
   }
 };
 if(mode==='F64')return arena.importNumeric(shape,read);
 if(mode==='F32')return arena.importCompact(shape,'F32',read);
 if(mode==='Q4'||mode==='Q8')return arena.importQuantized(shape,mode==='Q4'?4:8,read);
 if(mode==='native'){
   if(!['F32','F16','BF16'].includes(e.dtype))throw TypeError('compact import requires nonempty F32, F16 or BF16 tensor');
   return arena.importCompact(shape,e.dtype,i=>e.dtype==='F32'?read(i):data.getUint16(position(i),true));
 }
 throw TypeError('unsupported weight import mode');
}
export function openSafeTensors(buffer,parse,{maxFileBytes=128*1024*1024,maxHeaderBytes=1024*1024}={}){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<10||buffer.byteLength>maxFileBytes)throw RangeError('safetensors file size limit or truncated file');
 const data=new DataView(buffer),n=safeTensorHeaderLength(data,buffer.byteLength,maxHeaderBytes),start=8+n;
 const header=new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,n)),index=safeTensorIndex(header,start,buffer.byteLength,parse);
 return {info:index.info,load:(arena,name,transpose=false)=>{const e=index.lookup(name);return safeTensorLoad(arena,e,data,start+e.lo,'F64',transpose);},loadCompact:(arena,name,transpose=false)=>{const e=index.lookup(name);return safeTensorLoad(arena,e,data,start+e.lo,'native',transpose);}};
}
export function openSafeTensorBlob(blob,parse,{maxFileBytes=2*1024*1024*1024,maxHeaderBytes=1024*1024,maxTensorBytes=128*1024*1024}={}){
 return (async()=>{
   if(!blob||!Number.isSafeInteger(blob.size)||blob.size<10||blob.size>maxFileBytes||typeof blob.slice!=='function')throw RangeError('safetensors stream file size limit');
   async function readRange(lo,hi){
     const data=await blob.slice(lo,hi).arrayBuffer();
     if(Object.prototype.toString.call(data)!=='[object ArrayBuffer]'||data.byteLength!==hi-lo)throw RangeError('truncated safetensors range');
     return data;
   }
   const prefix=await readRange(0,8),n=safeTensorHeaderLength(new DataView(prefix),blob.size,maxHeaderBytes),start=8+n;
   const header=new TextDecoder('utf-8',{fatal:true}).decode(await readRange(8,start)),index=safeTensorIndex(header,start,blob.size,parse);
   return {
     info:index.info,
     async prepare(name,mode='native',transpose=false){
       const e=index.lookup(name);
       if(!['native','F32','F64','Q4','Q8'].includes(mode)||typeof transpose!=='boolean')throw TypeError('invalid weight preparation mode');
       if(!e.shape.length||e.shape.includes(0)||(transpose&&e.shape.length!==2)||((mode==='Q4'||mode==='Q8')&&e.shape.length!==2))throw TypeError('invalid weight preparation shape');
       if(mode==='native'&&!['F32','F16','BF16'].includes(e.dtype))throw TypeError('compact import requires nonempty F32, F16 or BF16 tensor');
       if(e.hi-e.lo>maxTensorBytes)throw RangeError('safetensors per-tensor slice limit');
       const data=new DataView(await readRange(start+e.lo,start+e.hi));
       return {importInto:arena=>safeTensorLoad(arena,e,data,0,mode,transpose)};
     }
   };
 })();
}
export async function stageSafeTensorWeights(source,manifest,arena,{isCurrent=()=>true,importOne=fn=>fn(),onProgress=()=>{}}={}){
 if(!Array.isArray(manifest)||!manifest.length||manifest.length>512)throw TypeError('weight manifest must contain 1 to 512 entries');
 const names=new Set(),available=new Map(source.info().tensors.map(e=>[e.name,e]));
 const items=manifest.map(item=>{
   if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.name!=='string'||!available.has(item.name)||names.has(item.name)||!['native','F32','F64','Q4','Q8'].includes(item.mode)||typeof item.transpose!=='boolean')throw TypeError('invalid or duplicate weight manifest entry');
   names.add(item.name);return {name:item.name,mode:item.mode,transpose:item.transpose};
 });
 const prepared=new Map(),check=()=>{if(!isCurrent())throw Error('weight preparation cancelled');};
 try{
   for(let i=0;i<items.length;i++){
     check();const {name,mode,transpose}=items[i];
     const item=await source.prepare(name,mode,transpose);check();
     const h=importOne(()=>item.importInto(arena));prepared.set(name,h);
     onProgress(i+1,items.length,name);
   }
   check();return prepared;
 }catch(e){for(const h of prepared.values())if(arena.isHandle(h))arena.release(h);throw e;}
}

// Restricted Hugging Face ByteLevel BPE, including SmolLM2's Digits pretokenizer.
export function createByteBPE(doc,{charge=()=>{}}={}){
 const m=doc?.model,p=doc?.pre_tokenizer;
 const pre=p?.type==='Sequence'?p.pretokenizers:[p];
 const digits=Array.isArray(pre)&&pre.length===2&&pre[0]?.type==='Digits'&&pre[0].individual_digits===true;
 const byte=pre?.[digits?1:0];
 if(!m||m.type!=='BPE'||doc.normalizer!=null||(doc.post_processor!=null&&doc.post_processor.type!=='ByteLevel')||doc.padding!=null||doc.truncation!=null||doc.decoder?.type!=='ByteLevel'||m.dropout!=null||m.unk_token!=null||m.continuing_subword_prefix!=null||m.end_of_word_suffix!=null||m.byte_fallback===true||m.ignore_merges===true||!Array.isArray(pre)||pre.length!==(digits?2:1)||byte?.type!=='ByteLevel'||byte.add_prefix_space!==false||byte.use_regex!==true)throw TypeError('unsupported tokenizer configuration');
 if(!m.vocab||typeof m.vocab!=='object'||Array.isArray(m.vocab)||!Array.isArray(m.merges)||m.merges.length>100000)throw TypeError('invalid BPE vocabulary or merges');
 const vocab=new Map(Object.entries(m.vocab)),ids=new Map(),special=new Map(),specialIds=new Set(),ranks=new Map();
 if(!vocab.size||vocab.size>100000)throw RangeError('tokenizer vocabulary limit');
 for(const [t,id] of vocab){
   if(!t||t.length>1024||!Number.isSafeInteger(id)||id<0||id>=100000||ids.has(id))throw TypeError('invalid or duplicate token ID');
   ids.set(id,t);
 }
 const bs=[...Array.from({length:94},(_,i)=>33+i),...Array.from({length:12},(_,i)=>161+i),...Array.from({length:68},(_,i)=>174+i)];
 const chars=bs.slice();let extra=0;
 for(let b=0;b<256;b++)if(!bs.includes(b)){bs.push(b);chars.push(256+extra++);}
 const byteChar=Array(256),charByte=new Map();
 for(let i=0;i<256;i++){const c=String.fromCodePoint(chars[i]);byteChar[bs[i]]=c;charByte.set(c,bs[i]);}
 const added=doc.added_tokens??[];
 if(!Array.isArray(added)||added.length>128)throw TypeError('added token limit');
 for(const a of added){
   if(!a||typeof a.content!=='string'||!a.content||a.content.length>128||a.single_word||a.lstrip||a.rstrip||a.normalized||a.special!==true||vocab.get(a.content)!==a.id||special.has(a.content))throw TypeError('unsupported added token');
   special.set(a.content,a.id);specialIds.add(a.id);
 }
 for(let r=0;r<m.merges.length;r++){
   const pair=typeof m.merges[r]==='string'?m.merges[r].split(' '):m.merges[r];
   if(!Array.isArray(pair)||pair.length!==2||!pair.every(t=>typeof t==='string'&&vocab.has(t))||!vocab.has(pair.join('')))throw TypeError('invalid BPE merge');
   const key=pair[0]+'\u0000'+pair[1];if(ranks.has(key))throw TypeError('duplicate BPE merge');ranks.set(key,r);
 }
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{ignoreBOM:true});
 const specials=[...special.keys()].sort((a,b)=>b.length-a.length);
 const pattern=/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
 function encode(text){
   if(typeof text!=='string'||text.length>8192)throw RangeError('tokenizer input length limit');
   let work=0;const out=[];
   const tick=n=>{work+=n;if(work>4000000)throw RangeError('BPE work limit');charge(n);};
   function ordinary(s){
     const segments=digits?s.split(/(\p{N})/u).filter(Boolean):[s];
     for(const segment of segments)for(const match of segment.matchAll(pattern)){
       const mapped=Array.from(encoder.encode(match[0]),b=>byteChar[b]);
       tick(mapped.length);
       // With no unknown token or byte fallback, HF BPE skips bytes absent from the model vocabulary.
       let symbols=mapped.filter(c=>vocab.has(c));
       while(symbols.length>1){
         tick(symbols.length);let best=Infinity,key=null;
         for(let j=0;j+1<symbols.length;j++){
           const p=symbols[j]+'\u0000'+symbols[j+1],rank=ranks.get(p);
           if(rank!==undefined&&rank<best){best=rank;key=p;}
         }
         if(key===null)break;
         const next=[];
         for(let j=0;j<symbols.length;j++){
           if(j+1<symbols.length&&symbols[j]+'\u0000'+symbols[j+1]===key){next.push(symbols[j]+symbols[j+1]);j++;}
           else next.push(symbols[j]);
         }
         symbols=next;
       }
       for(const token of symbols)out.push(vocab.get(token));
     }
   }
   let pos=0;
   while(pos<text.length){
     tick((text.length-pos)*Math.max(1,specials.length));
     let at=text.length,token=null;
     for(const s of specials){const i=text.indexOf(s,pos);if(i>=0&&i<at){at=i;token=s;}}
     ordinary(text.slice(pos,at));
     if(token===null)break;
     out.push(special.get(token));pos=at+token.length;
   }
   return out;
 }
 function decode(tokens,skipSpecial=false){
   if(!Array.isArray(tokens)||tokens.length>32768||typeof skipSpecial!=='boolean')throw TypeError('invalid token sequence');
   const bytes=[];let result='',work=0;
   const flush=()=>{result+=decoder.decode(Uint8Array.from(bytes));bytes.length=0;};
   for(const id of tokens){
     const t=ids.get(id);if(!t)throw TypeError('unknown token ID');
     work+=t.length;if(work>131072)throw RangeError('decoded text limit');charge(t.length);
     if(specialIds.has(id)){if(!skipSpecial){flush();result+=t;}continue;}
     for(const c of t){const b=charByte.get(c);if(b===undefined)throw TypeError('non-byte BPE token');bytes.push(b);}
   }
   flush();return result;
 }
 return {encode,decode,info:()=>({vocabSize:vocab.size,merges:ranks.size,specialTokens:special.size,individualDigits:digits})};
}
// Strict first target: official SmolLM2-135M, tied embeddings and bias-free Llama.
export function smol135Plan(config,info,bits=4){
 const expected={model_type:'llama',hidden_size:576,intermediate_size:1536,num_hidden_layers:30,num_attention_heads:9,num_key_value_heads:3,vocab_size:49152,rope_theta:100000,rms_norm_eps:0.00001,tie_word_embeddings:true,hidden_act:'silu',max_position_embeddings:8192,attention_bias:false};
 if(!config||Object.entries(expected).some(([k,v])=>config[k]!==v)||config.rope_scaling!=null||config.rope_interleaved===true||config.mlp_bias===true||![4,8].includes(bits))throw TypeError('unsupported SmolLM2-135M configuration');
 if(!Array.isArray(info?.tensors))throw TypeError('open checkpoint first');
 const index=new Map(info.tensors.map(t=>[t.name,t])),manifest=[],mode='Q'+bits;
 const add=(name,shape,format,transpose=false)=>{
   const t=index.get(name);
   if(!t||!Array.isArray(t.shape)||t.shape.length!==shape.length||t.shape.some((d,i)=>d!==shape[i])||!['F32','F16','BF16'].includes(t.dtype))throw TypeError('missing or incompatible SmolLM2 weight: '+name);
   manifest.push({name,mode:format,transpose});
 };
 add('model.embed_tokens.weight',[49152,576],index.get('model.embed_tokens.weight')?.dtype==='BF16'?'native':'F32');
 for(let i=0;i<30;i++){
   const p='model.layers.'+i+'.';
   add(p+'input_layernorm.weight',[576],'F32');
   add(p+'post_attention_layernorm.weight',[576],'F32');
   for(const [suffix,shape] of [
     ['self_attn.q_proj.weight',[576,576]],['self_attn.k_proj.weight',[192,576]],['self_attn.v_proj.weight',[192,576]],['self_attn.o_proj.weight',[576,576]],
     ['mlp.gate_proj.weight',[1536,576]],['mlp.up_proj.weight',[1536,576]],['mlp.down_proj.weight',[576,1536]]
   ])add(p+suffix,shape,mode,true);
 }
 add('model.norm.weight',[576],'F32');
 // The shared LM head is not loaded a second time.
 return manifest;
}


// Host-side orchestration. A step is synchronous, yielding is a host decision.
// Bounded sampling over last-token logits. Greedy is deterministic, including ties.
// One decision path for the sampler and optional scientific inspection.
function logitDecision(logits,{temperature=0,topK=40,topP=0.95,random=Math.random}={},inspect=false){
 if(!Array.isArray(logits)||!logits.length||logits.length>100000||!logits.every(Number.isFinite)||!Number.isFinite(temperature)||temperature<0||temperature>2||!Number.isSafeInteger(topK)||topK<0||topK>100000||!Number.isFinite(topP)||topP<=0||topP>1)throw TypeError('invalid sampling parameters or logits');
 let best=0;for(let i=1;i<logits.length;i++)if(logits[i]>logits[best])best=i;
 if(temperature===0&&!inspect)return best;
 const ranked=logits.map((v,id)=>({v,id})).sort((a,b)=>b.v-a.v||a.id-b.id);
 const candidates=temperature===0?ranked.slice(0,1):ranked.slice(0,topK||logits.length);
 let total=0;for(const c of candidates){c.p=temperature===0?1:Math.exp((c.v-logits[best])/temperature);total+=c.p;}
 let retained=0,end=0;do{retained+=candidates[end++].p;}while(end<candidates.length&&retained<topP*total);
 let selected=best;
 if(temperature!==0){
   const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw RangeError('invalid random sample');
   let target=r*retained;selected=candidates[end-1].id;
   for(let i=0;i<end;i++){target-=candidates[i].p;if(target<0){selected=candidates[i].id;break;}}
 }
 if(!inspect)return selected;
 const log2=Math.LN2,delta=v=>v-logits[best];
 const distribution=t=>{
   if(t===0)return {entropyBits:0,logZ:0};
   let z=0,moment=0;for(const v of logits){const d=delta(v)/t,p=Math.exp(d);z+=p;if(p>0)moment+=p*d;}
   return {entropyBits:Math.max(0,(Math.log(z)-moment/z)/log2),logZ:Math.log(z)};
 };
 const raw=distribution(1),tempered=temperature===1?raw:distribution(temperature);
 const retainedMap=new Map();let samplingEntropyBits=0;
 for(let i=0;i<end;i++){const c=candidates[i],p=c.p/retained;retainedMap.set(c.id,p);if(p>0)samplingEntropyBits-=p*Math.log2(p);}
 const row=c=>({id:c.id,logit:c.v,modelProbability:Math.exp(delta(c.v)-raw.logZ),samplingProbability:retainedMap.get(c.id)??0});
 const top=ranked.slice(0,10).map(row),chosen=row({id:selected,v:logits[selected]});
 if(!top.some(c=>c.id===selected))top.push(chosen);
 return {selected,chosen,top,vocabSize:logits.length,modelEntropyBits:raw.entropyBits,temperatureEntropyBits:tempered.entropyBits,samplingEntropyBits:Math.max(0,samplingEntropyBits),effectiveVocab:2**raw.entropyBits,samplingSupport:end,modelSurprisalBits:(raw.logZ-delta(logits[selected]))/log2,temperature,topK,topP};
}
export function sampleLogits(logits,options={}){return logitDecision(logits,options);}
export function inspectLogits(logits,options={}){return logitDecision(logits,options,true);}
// Read-only residual probe; lens projection uses the same final norm and shared head.
export function makeLayerObservation(arena,layer,input,output,gamma,emb,eps,attention,lens=false){
 const a=arena.json(input),b=arena.json(output);
 if(a.length!==1||b.length!==1||!a[0].length||a[0].length!==b[0].length)throw TypeError('layer probe requires one-token residuals');
 const x=a[0],y=b[0],n=x.length;
 let sx=0,sy=0,sd=0,dot=0,max=0;
 for(let j=0;j<n;j++){sx+=x[j]*x[j];sy+=y[j]*y[j];sd+=(y[j]-x[j])**2;dot+=x[j]*y[j];max=Math.max(max,Math.abs(y[j]));}
 const result={layer:layer+1,inputRms:Math.sqrt(sx/n),outputRms:Math.sqrt(sy/n),updateRms:Math.sqrt(sd/n),cosine:sx>0&&sy>0?Math.max(-1,Math.min(1,dot/Math.sqrt(sx*sy))):null,maxAbs:max,attention};
 if(lens){
   let norm,scaled,logits;
   try{
     norm=arena.rmsNorm(output,eps);scaled=arena.binary(norm,gamma,'mul');logits=arena.tiedLogits(scaled,emb);
     const row=arena.json(logits)[0],d=inspectLogits(row,{temperature:0});
     result.lens={top:d.top.slice(0,5),entropyBits:d.modelEntropyBits,topId:d.selected};
   }finally{for(const h of [logits,scaled,norm])if(h&&arena.isHandle(h))arena.release(h);}
 }
 return result;
}

export function smolChatPrompt(prompt){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>8000||/<\|im_(?:start|end)\|>|<\|endoftext\|>/.test(prompt))throw TypeError('invalid chat prompt or reserved chat marker');
 return '<|im_start|>system\nYou are a helpful AI assistant named SmolLM, trained by Hugging Face<|im_end|>\n<|im_start|>user\n'+prompt+'<|im_end|>\n<|im_start|>assistant\n';
}

// Fit complete recent conversational turns into the bounded model context.
export function smolConversation(tokenizer,history,prompt,limit=480){
 if(!Array.isArray(history)||history.length>32||!Number.isSafeInteger(limit)||limit<1||limit>480||typeof tokenizer?.encode!=='function')throw TypeError('invalid conversation context');
 const base=smolChatPrompt(prompt),prefix=base.slice(0,base.indexOf('<|im_start|>user\n')),tail=base.slice(prefix.length);
 const valid=s=>typeof s==='string'&&s.length<=8000&&!/<\|im_(?:start|end)\|>|<\|endoftext\|>/.test(s);
 const turns=history.map(t=>{if(!valid(t.user)||!valid(t.assistant))throw TypeError('invalid history turn');return '<|im_start|>user\n'+t.user+'<|im_end|>\n<|im_start|>assistant\n'+t.assistant+'<|im_end|>\n';});
 for(let dropped=0;dropped<=turns.length;dropped++){
   const text=prefix+turns.slice(dropped).join('')+tail;
   if(text.length>8192)continue;
   const ids=tokenizer.encode(text);
   if(ids.length&&ids.length<=limit)return {ids,included:turns.length-dropped,dropped};
 }
 throw RangeError('Latest question exceeds the available context; shorten it.');
}

export async function generateTokenSequence(promptIds,maxNew,eos,{next,isCurrent=()=>true,onProgress=()=>{},yieldControl=async()=>{},maxPrompt=128}){
 const valid=id=>Number.isSafeInteger(id)&&id>=0&&id<100000;
 if(!Array.isArray(promptIds)||!promptIds.length||!Number.isSafeInteger(maxPrompt)||maxPrompt<1||maxPrompt>480||promptIds.length>maxPrompt||!promptIds.every(valid)||!Number.isSafeInteger(maxNew)||maxNew<1||maxNew>32||!valid(eos)||typeof next!=='function')throw TypeError('generation requires bounded prompt tokens, 1..32 new tokens and a valid EOS ID');
 const generated=[];let predicted=null,consumed=0;
 const stop=reason=>({generated:generated.slice(),consumed,reason});
 for(const id of promptIds){
   if(!isCurrent())return stop('cancelled');
   predicted=await next(id);if(!isCurrent())return stop('cancelled');if(!valid(predicted))throw TypeError('invalid predicted token');
   consumed++;onProgress({phase:'prefill',consumed,total:promptIds.length,generated:[]});
   await yieldControl();
 }
 for(let i=0;i<maxNew;i++){
   if(!isCurrent())return stop('cancelled');
   generated.push(predicted);
   onProgress({phase:'decode',consumed,total:maxNew,generated:generated.slice()});
   if(predicted===eos)return stop('eos');
   if(i+1===maxNew)return stop('limit');
   await yieldControl();
   if(!isCurrent())return stop('cancelled');
   predicted=await next(predicted);if(!isCurrent())return stop('cancelled');if(!valid(predicted))throw TypeError('invalid predicted token');
   consumed++;
 }
 return stop('limit');
}


// WGSL source is generated from validated dimensions, never from user shader text.
export function compileGpuMatrix(m,k,n,dtype,scaleOffset=0){
 if(![m,k,n].every(x=>Number.isSafeInteger(x)&&x>0)||m*k*n>32000000||!['F32','BF16','Q8','Q4'].includes(dtype))throw RangeError('GPU matrix dimensions, dtype or work limit');
 const packed=dtype==='Q8'||dtype==='Q4',minOffset=Math.ceil(Math.ceil(k*n*(dtype==='Q4'?0.5:1))/4)*4;
 if(packed&&scaleOffset!==minOffset||!packed&&scaleOffset!==0)throw RangeError('GPU weight scale layout');
 const u=x=>String(x)+'u';
 const scale='bitcast<f32>(w['+u(scaleOffset/4)+'+j])';
 const value=dtype==='F32'?'bitcast<f32>(w[p])':dtype==='BF16'?'bitcast<f32>(((w[p/2u] >> ((p%2u)*16u)) & 65535u) << 16u)':dtype==='Q8'?'f32(bitcast<i32>(((w[p/4u] >> ((p%4u)*8u)) & 255u) << 24u) >> 24u) * '+scale:'f32(bitcast<i32>(((w[p/8u] >> ((p%8u)*4u)) & 15u) << 28u) >> 28u) * '+scale;
 return [
 '@group(0) @binding(0) var<storage,read> x: array<f32>;',
 '@group(0) @binding(1) var<storage,read> w: array<u32>;',
 '@group(0) @binding(2) var<storage,read_write> y: array<f32>;',
 '@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3<u32>) {',
 ' let col = id.x; if (col >= '+u(m*n)+') { return; }',
 ' let row = col / '+u(n)+'; let j = col % '+u(n)+';',
 ' var sum: f32 = 0.0;',
 ' for (var t: u32 = 0u; t < '+u(k)+'; t = t + 1u) {',
 '   let p = t * '+u(n)+' + j;',
 '   let weight = '+value+';',
 '   sum = sum + x[row * '+u(k)+' + t] * weight;',
 ' }',
 ' y[col] = sum;',
 '}'
 ].join('\n');
}
// Eight adjacent output columns, each reduced over independent K lanes.
export function compileGpuGemv(k,n,dtype,scaleOffset=0,lanes=8){
 compileGpuMatrix(1,k,n,dtype,scaleOffset); // same shape and packed-layout validation
 if(![4,8,16,32].includes(lanes))throw RangeError('GPU GEMV reduction lanes');
 const u=x=>String(x)+'u',scale='bitcast<f32>(w['+u(scaleOffset/4)+'+j])';
 const value=dtype==='F32'?'bitcast<f32>(w[p])':dtype==='BF16'?'bitcast<f32>(((w[p/2u] >> ((p%2u)*16u)) & 65535u) << 16u)':dtype==='Q8'?'f32(bitcast<i32>(((w[p/4u] >> ((p%4u)*8u)) & 255u) << 24u) >> 24u) * '+scale:'f32(bitcast<i32>(((w[p/8u] >> ((p%8u)*4u)) & 15u) << 28u) >> 28u) * '+scale;
 return [
 '@group(0) @binding(0) var<storage,read> x: array<f32>;',
 '@group(0) @binding(1) var<storage,read> w: array<u32>;',
 '@group(0) @binding(2) var<storage,read_write> y: array<f32>;',
 'var<workgroup> partial: array<f32,'+(8*lanes)+'>;',
 '@compute @workgroup_size(8,'+lanes+') fn main(@builtin(workgroup_id) wg: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {',
 ' let j=wg.x*8u+lid.x; let idx=lid.y*8u+lid.x;',
 ' var sum:f32=0.0;',
 ' if(j<'+u(n)+'){for(var t=lid.y;t<'+u(k)+';t=t+'+u(lanes)+'){let p=t*'+u(n)+'+j;sum=sum+x[t]*('+value+');}}',
 ' partial[idx]=sum; workgroupBarrier();',
 ' for(var stride='+u(lanes/2)+';stride>0u;stride=stride/2u){if(lid.y<stride){partial[idx]=partial[idx]+partial[idx+stride*8u];}workgroupBarrier();}',
 ' if(lid.y==0u && j<'+u(n)+'){y[j]=partial[idx];}',
 '}'
 ].join('\n');
}
// Device lifetime belongs to the host. GPU handles have no user-visible buffer address.
// GPU activations are token-major F32 matrices. No host readback between kernels.
export function compileGpuActivation(op,m,n,{epsilon=0.00001,broadcast=false,heads=1,offset=0,theta=10000}={}){
 const count=m*n;
 if(![m,n].every(x=>Number.isSafeInteger(x)&&x>0)||count>1000000||!['rmsnorm','swiglu','add','mul','rope'].includes(op))throw RangeError('GPU activation dimensions or operation');
 const unary=op==='rmsnorm'||op==='rope',u=x=>String(x)+'u';
 const literal=x=>{const s=String(Math.fround(x));return /[.eE]/.test(s)?s:s+'.0';};
 const lines=['@group(0) @binding(0) var<storage,read> x: array<f32>;',
   ...(unary?[]:['@group(0) @binding(1) var<storage,read> z: array<f32>;']),
   '@group(0) @binding('+(unary?1:2)+') var<storage,read_write> y: array<f32>;'];
 if(op==='rmsnorm'){
   if(!Number.isFinite(epsilon)||epsilon<=0||Math.fround(epsilon)<=0||!Number.isFinite(Math.fround(epsilon))||n>8192)throw RangeError('GPU RMSNorm epsilon or width');
   // One workgroup per row: max-rescaled sum of squares and shared reduction.
   lines.push('var<workgroup> partial: array<f32,64>;',
    'var<workgroup> rowScale: f32;','var<workgroup> invRms: f32;',
    '@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wg: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {',
    ' let lane=lid.x; let base=wg.x*'+u(n)+';',
    ' var mx: f32=sqrt('+literal(epsilon)+');',
    ' for(var j=lane;j<'+u(n)+';j=j+64u){mx=max(mx,abs(x[base+j]));}',
    ' partial[lane]=mx; workgroupBarrier();',
    ' for(var stride=32u;stride>0u;stride=stride/2u){if(lane<stride){partial[lane]=max(partial[lane],partial[lane+stride]);}workgroupBarrier();}',
    ' if(lane==0u){rowScale=partial[0];} workgroupBarrier();',
    ' let scale=rowScale; var ss:f32=0.0;',
    ' for(var j=lane;j<'+u(n)+';j=j+64u){let a=x[base+j]/scale;ss=ss+a*a;}',
    ' partial[lane]=ss; workgroupBarrier();',
    ' for(var stride=32u;stride>0u;stride=stride/2u){if(lane<stride){partial[lane]=partial[lane]+partial[lane+stride];}workgroupBarrier();}',
    ' if(lane==0u){let e=sqrt('+literal(epsilon)+')/scale; invRms=inverseSqrt(partial[0]/'+literal(n)+'+e*e);} workgroupBarrier();',
    ' for(var j=lane;j<'+u(n)+';j=j+64u){y[base+j]=(x[base+j]/scale)*invRms;}','}');
 }else{
   lines.push('@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3<u32>) {',
    ' let i=id.x; if(i>='+u(count)+'){return;}');
   if(op==='rope'){
     if(!Number.isSafeInteger(heads)||heads<1||n%heads||n/heads%2||!Number.isSafeInteger(offset)||offset<0||offset+m>65536||!Number.isFinite(theta)||theta<1||!Number.isFinite(Math.fround(theta)))throw RangeError('GPU RoPE dimensions or parameters');
     const dim=n/heads,half=dim/2;
     // Host computes the positional constants in double precision; no activation readback.
     // This avoids backend-dependent approximate GPU trigonometry and pow.
     if(m*half>8192)throw RangeError('GPU RoPE coefficient table limit');
     const cs=[],ss=[];
     for(let t=0;t<m;t++)for(let j=0;j<half;j++){
       const angle=(offset+t)*Math.pow(theta,-j/half);
       cs.push(literal(Math.cos(angle)));ss.push(literal(Math.sin(angle)));
     }
     lines.push(' let c=i%'+u(dim)+'; let j=c%'+u(half)+'; let base=i-c;',
      ' let at=(i/'+u(n)+')*'+u(half)+'+j;',
      ' var ct=array<f32,'+(m*half)+'>('+cs.join(',')+');',
      ' var st=array<f32,'+(m*half)+'>('+ss.join(',')+');',
      ' let co=ct[at]; let si=st[at];',
      ' let a=x[base+j]; let b=x[base+j+'+u(half)+'];',
      ' if(c<'+u(half)+'){y[i]=a*co-b*si;}else{y[i]=a*si+b*co;}');
   }else{
     const index=broadcast?'i%'+u(n):'i';
     if(op==='swiglu')lines.push(' let a=x[i]; let e=exp(-abs(a)); var sig:f32=0.0; if(a>=0.0){sig=1.0/(1.0+e);}else{sig=e/(1.0+e);} y[i]=a*sig*z['+index+'];');
     else lines.push(' y[i]=x[i]'+(op==='add'?'+':'*')+'z['+index+'];');
   }
   lines.push('}');
 }
 return lines.join('\n');
}

// One workgroup per query head; keys and values are token-major in persistent buffers.
export function compileGpuAttention(qheads,kvheads,dim,length){
 if(![qheads,kvheads,dim,length].every(x=>Number.isSafeInteger(x)&&x>0)||qheads>32||qheads%kvheads||dim>256||length>512)throw RangeError('GPU attention dimensions');
 const u=x=>String(x)+'u';
 return [
 '@group(0) @binding(0) var<storage,read> q: array<f32>;',
 '@group(0) @binding(1) var<storage,read> k: array<f32>;',
 '@group(0) @binding(2) var<storage,read> v: array<f32>;',
 '@group(0) @binding(3) var<storage,read_write> y: array<f32>;',
 'var<workgroup> scores: array<f32,512>;',
 'var<workgroup> partial: array<f32,64>;',
 'var<workgroup> maxScore: f32; var<workgroup> invSum: f32;',
 '@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wg:vec3<u32>, @builtin(local_invocation_id) lid:vec3<u32>){',
 ' let head=wg.x; let lane=lid.x; let kh=head/'+u(qheads/kvheads)+';',
 ' var mx:f32=-3.402823e38;',
 ' for(var t=lane;t<'+u(length)+';t=t+64u){',
 '   var dot:f32=0.0; for(var d=0u;d<'+u(dim)+';d=d+1u){dot=dot+q[head*'+u(dim)+'+d]*k[(t*'+u(kvheads)+'+kh)*'+u(dim)+'+d];}',
 '   let score=dot*inverseSqrt(f32('+u(dim)+')); scores[t]=score; mx=max(mx,score);',
 ' }',
 ' partial[lane]=mx;workgroupBarrier();',
 ' for(var stride=32u;stride>0u;stride=stride/2u){if(lane<stride){partial[lane]=max(partial[lane],partial[lane+stride]);}workgroupBarrier();}',
 ' if(lane==0u){maxScore=partial[0];}workgroupBarrier();',
 ' var sum:f32=0.0;for(var t=lane;t<'+u(length)+';t=t+64u){let p=exp(scores[t]-maxScore);scores[t]=p;sum=sum+p;}',
 ' partial[lane]=sum;workgroupBarrier();',
 ' for(var stride=32u;stride>0u;stride=stride/2u){if(lane<stride){partial[lane]=partial[lane]+partial[lane+stride];}workgroupBarrier();}',
 ' if(lane==0u){invSum=1.0/partial[0];}workgroupBarrier();',
 ' for(var d=lane;d<'+u(dim)+';d=d+64u){var acc:f32=0.0;for(var t=0u;t<'+u(length)+';t=t+1u){acc=acc+(scores[t]*invSum)*v[(t*'+u(kvheads)+'+kh)*'+u(dim)+'+d];}y[head*'+u(dim)+'+d]=acc;}',
 '}'
 ].join('\n');
}

// GPU-resident tied embedding table, layout [vocabulary,hidden], BF16 or F32.
export function compileGpuEmbedding(vocab,dim,id,dtype){
 if(![vocab,dim].every(x=>Number.isSafeInteger(x)&&x>0)||vocab>100000||dim>8192||!Number.isSafeInteger(id)||id<0||id>=vocab||!['F32','BF16'].includes(dtype))throw RangeError('GPU embedding parameters');
 const load=dtype==='F32'?'bitcast<f32>(w[p])':'bitcast<f32>(((w[p/2u] >> ((p%2u)*16u)) & 65535u) << 16u)';
 return [
 '@group(0) @binding(0) var<storage,read> w: array<u32>;',
 '@group(0) @binding(1) var<storage,read_write> y: array<f32>;',
 '@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3<u32>){',
 ' let j=id.x;if(j>='+dim+'u){return;}let p='+id+'u*'+dim+'u+j;',
 ' y[j]='+load+';','}'
 ].join('\n');
}
export function compileGpuTiedLogits(vocab,dim,dtype){
 if(![vocab,dim].every(x=>Number.isSafeInteger(x)&&x>0)||vocab>65535||dim>8192||vocab*dim>32000000||!['F32','BF16'].includes(dtype))throw RangeError('GPU tied logits dimensions');
 const load=dtype==='F32'?'bitcast<f32>(w[p])':'bitcast<f32>(((w[p/2u] >> ((p%2u)*16u)) & 65535u) << 16u)';
 return [
 '@group(0) @binding(0) var<storage,read> x: array<f32>;',
 '@group(0) @binding(1) var<storage,read> w: array<u32>;',
 '@group(0) @binding(2) var<storage,read_write> y: array<f32>;',
 'var<workgroup> partial: array<f32,64>;',
 '@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wg:vec3<u32>, @builtin(local_invocation_id) lid:vec3<u32>){',
 ' let lane=lid.x;let base=wg.x*'+dim+'u;var acc:f32=0.0;',
 ' for(var j=lane;j<'+dim+'u;j=j+64u){let p=base+j;acc=acc+x[j]*('+load+');}',
 ' partial[lane]=acc;workgroupBarrier();',
 ' for(var stride=32u;stride>0u;stride=stride/2u){if(lane<stride){partial[lane]=partial[lane]+partial[lane+stride];}workgroupBarrier();}',
 ' if(lane==0u){y[wg.x]=partial[0];}','}'
 ].join('\n');
}

export function createGpuTensorArena(device,{usage=globalThis.GPUBufferUsage,mapMode=globalThis.GPUMapMode,maxBytes=128*1024*1024,maxHandles=256,charge=()=>{}}={}){
 if(!device||!usage||!mapMode||!Number.isSafeInteger(maxBytes)||maxBytes<4096||maxBytes>256*1024*1024||!Number.isSafeInteger(maxHandles)||maxHandles<1||maxHandles>1024)throw TypeError('invalid GPU arena options');
 const handles=new Map(),pipelines=new Map(),retired=new Set(),gpuCaches=new Map();
 let used=0,pending=0,closed=false,failure=null,reading=false;
 const live=()=>{if(closed||failure)throw Error('GPU arena unavailable: '+(failure??'closed'));};
 const failed=e=>{if(!closed)failure=String(e?.message??e??'device lost');};
 device.lost?.then(info=>failed(info));
 device.addEventListener?.('uncapturederror',event=>failed(event.error));
 const get=h=>{live();const r=handles.get(h);if(!r)throw TypeError('invalid or released GPU tensor');return r;};
 function allocate(shape,dtype,bytes,scaleOffset=0){
   live();
   if(handles.size>=maxHandles||used+bytes>maxBytes||bytes>device.limits.maxBufferSize||bytes>device.limits.maxStorageBufferBindingSize)throw RangeError('GPU arena memory or handle limit');
   const buffer=device.createBuffer({size:bytes,usage:usage.STORAGE|usage.COPY_SRC|usage.COPY_DST});
   const h=Object.freeze(Object.create(null));handles.set(h,{shape:shape.slice(),dtype,bytes,scaleOffset,buffer});used+=bytes;return h;
 }
 function track(){
   pending++;
   device.queue.onSubmittedWorkDone().then(()=>{pending--;},e=>{pending--;failed(e);});
 }
 function checkQueue(){live();if(pending>=32)throw RangeError('GPU queue limit; read result or wait for completion');}
 function release(h){
   const r=get(h);handles.delete(h);retired.add(r);
   // Account for released buffers until their queued work completes.
   const retire=()=>{if(retired.delete(r)){r.buffer.destroy();used-=r.bytes;}};
   device.queue.onSubmittedWorkDone().then(retire,e=>{retire();failed(e);});return null;
 }
 function upload(snapshot){
   checkQueue();
   const {shape,dtype,scaleOffset,data}=snapshot??{};
   if(!Array.isArray(shape)||shape.length!==2||!shape.every(d=>Number.isSafeInteger(d)&&d>0)||!['F32','BF16','Q8','Q4'].includes(dtype)||!(data instanceof Uint8Array))throw TypeError('GPU upload requires supported rank-two CPU tensor');
   const [k,n]=shape,count=k*n,packed=dtype==='Q8'||dtype==='Q4';
   const width={F32:4,BF16:2,Q8:1,Q4:0.5}[dtype],offset=packed?Math.ceil(Math.ceil(count*width)/4)*4:0;
   const bytes=Math.ceil((packed?offset+4*n:count*width)/8)*8;
   if(!Number.isSafeInteger(count)||data.byteLength!==bytes||scaleOffset!==offset)throw RangeError('invalid GPU tensor layout');
   charge(count);const h=allocate(shape,dtype,bytes,offset);
   try{device.queue.writeBuffer(get(h).buffer,0,data);track();return h;}
   catch(e){release(h);throw e;}
 }
 function dispatch(shape,records,source,key,groups,work){
   checkQueue();
   if(groups>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError('GPU dispatch limit');
   charge(work);
   const count=shape[0]*shape[1],out=allocate(shape,'F32',Math.ceil(count*4/8)*8);
   try{
     let pipeline=pipelines.get(key);
     if(!pipeline){
       pipeline=device.createComputePipeline({layout:'auto',compute:{module:device.createShaderModule({code:source}),entryPoint:'main'}});
       if(pipelines.size>=32)pipelines.delete(pipelines.keys().next().value);
       pipelines.set(key,pipeline);
     }
     const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[...records,get(out)].map((r,binding)=>({binding,resource:{buffer:r.buffer}}))});
     const enc=device.createCommandEncoder(),pass=enc.beginComputePass();
     pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(groups);pass.end();device.queue.submit([enc.finish()]);track();
     return out;
   }catch(e){release(out);throw e;}
 }
 function matmul(a,b,{strategy='reference',lanes=8}={}){
   const x=get(a),w=get(b);
   if(x.dtype!=='F32'||x.shape[1]!==w.shape[0])throw TypeError('GPU matmul requires F32 activations and compatible weights');
   const [m,k]=x.shape,n=w.shape[1];
   if(strategy==='parallel'){
     if(m!==1)throw RangeError('Parallel GEMV requires one activation row');
     if(![4,8,16,32].includes(lanes)||8*lanes>(device.limits.maxComputeInvocationsPerWorkgroup??256)||lanes>(device.limits.maxComputeWorkgroupSizeY??256)||8*lanes*4>(device.limits.maxComputeWorkgroupStorageSize??16384))throw RangeError('GPU GEMV device limit');
     return dispatch([m,n],[x,w],compileGpuGemv(k,n,w.dtype,w.scaleOffset,lanes),'gemv:'+ [k,n,w.dtype,lanes].join(':'),Math.ceil(n/8),6*k*n+n+8*lanes*Math.ceil(n/8));
   }
   if(strategy!=='reference')throw RangeError('Unknown GPU matrix strategy');
   return dispatch([m,n],[x,w],compileGpuMatrix(m,k,n,w.dtype,w.scaleOffset),'mm:'+ [m,k,n,w.dtype].join(':'),Math.ceil(m*n/64),6*m*k*n+m*n);
 }
 function activation(op,a,b,opts={}){
   const x=get(a),[m,n]=x.shape,records=[x];let broadcast=false;
   if(x.dtype!=='F32')throw TypeError('GPU activation requires F32');
   if(['add','mul','swiglu'].includes(op)){
     const z=get(b);
     if(z.dtype!=='F32'||z.shape[1]!==n||(z.shape[0]!==m&&(op==='swiglu'||z.shape[0]!==1)))throw TypeError('incompatible GPU activation shapes');
     broadcast=z.shape[0]===1&&m!==1;records.push(z);
   }
   const options={...opts,broadcast};
   const source=compileGpuActivation(op,m,n,options);
   return dispatch([m,n],records,source,'act:'+op+':'+m+':'+n+':'+JSON.stringify(options),op==='rmsnorm'?m:Math.ceil(m*n/64),12*m*n);
 }
 function embedding(h,id){
   const w=get(h),[vocab,dim]=w.shape;
   return dispatch([1,dim],[w],compileGpuEmbedding(vocab,dim,id,w.dtype),'emb:'+vocab+':'+dim+':'+id+':'+w.dtype,Math.ceil(dim/64),dim);
 }
 function tiedLogits(a,b){
   const x=get(a),w=get(b),[vocab,dim]=w.shape;
   if(x.dtype!=='F32'||x.shape[0]!==1||x.shape[1]!==dim)throw TypeError('GPU tied logits requires a single matching FP32 activation row');
   return dispatch([1,vocab],[x,w],compileGpuTiedLogits(vocab,dim,w.dtype),'tied:'+vocab+':'+dim+':'+w.dtype,vocab,6*vocab*dim+vocab);
 }
 function cacheGet(h){live();const c=gpuCaches.get(h);if(!c)throw TypeError('invalid GPU KV cache');return c;}
 function kvCreate(heads,capacity,dim){
   live();if(![heads,capacity,dim].every(x=>Number.isSafeInteger(x)&&x>0)||heads>32||capacity>512||dim>256||gpuCaches.size>=128)throw RangeError('GPU KV cache dimensions or limit');
   const shape=[capacity,heads*dim],bytes=Math.ceil(capacity*heads*dim*4/8)*8;
   charge(capacity*heads*dim*2);let k,v;
   try{k=allocate(shape,'F32',bytes);v=allocate(shape,'F32',bytes);
     const h=Object.freeze(Object.create(null));gpuCaches.set(h,{k,v,heads,capacity,dim,length:0});return h;
   }catch(e){if(k)release(k);if(v)release(v);throw e;}
 }
 function kvInfo(h){const c=cacheGet(h);return {length:c.length,capacity:c.capacity,heads:c.heads,dim:c.dim};}
 function kvAppend(h,k,v){
   checkQueue();const c=cacheGet(h),a=get(k),b=get(v),width=c.heads*c.dim,n=a.shape[0];
   if(a.dtype!=='F32'||b.dtype!=='F32'||a.shape[1]!==width||b.shape[1]!==width||b.shape[0]!==n||c.length+n>c.capacity)throw RangeError('GPU KV append shape or capacity');
   charge(2*n*width);
   const enc=device.createCommandEncoder(),offset=c.length*width*4,bytes=n*width*4;
   enc.copyBufferToBuffer(a.buffer,0,get(c.k).buffer,offset,bytes);
   enc.copyBufferToBuffer(b.buffer,0,get(c.v).buffer,offset,bytes);
   device.queue.submit([enc.finish()]);track();c.length+=n;return c.length;
 }
 function kvAttention(q,h,qheads){
   const c=cacheGet(h),a=get(q);
   if(a.dtype!=='F32'||a.shape[0]!==1||!Number.isSafeInteger(qheads)||a.shape[1]!==qheads*c.dim||!c.length)throw TypeError('GPU attention requires one appended query token');
   const source=compileGpuAttention(qheads,c.heads,c.dim,c.length);
   return dispatch([1,qheads*c.dim],[a,get(c.k),get(c.v)],source,'attn:'+ [qheads,c.heads,c.dim,c.length].join(':'),qheads,qheads*c.length*(4*c.dim+12));
 }
 function kvClear(h){cacheGet(h).length=0;return null;}
 function kvFree(h){const c=cacheGet(h);gpuCaches.delete(h);release(c.k);release(c.v);return null;}
 async function flush(){live();await device.queue.onSubmittedWorkDone();live();}
 async function read(h){
   const r=get(h),count=r.shape[0]*r.shape[1];
   if(r.dtype!=='F32'||count>65536||reading||used+r.bytes>maxBytes)throw RangeError('GPU readback requires F32, at most 65536 values and available readback memory');
   reading=true;let b=null,mapped=false,scope=false;
   try{
     device.pushErrorScope('validation');scope=true;
     b=device.createBuffer({size:r.bytes,usage:usage.COPY_DST|usage.MAP_READ});used+=r.bytes;
     const enc=device.createCommandEncoder();enc.copyBufferToBuffer(r.buffer,0,b,0,r.bytes);device.queue.submit([enc.finish()]);
     const err=await device.popErrorScope();scope=false;if(err)throw Error(err.message);
     await b.mapAsync(mapMode.READ);mapped=true;live();
     const v=new Float32Array(b.getMappedRange(),0,count);
     if(!v.every(Number.isFinite))throw RangeError('nonfinite GPU result');
     return Array.from({length:r.shape[0]},(_,i)=>Array.from(v.subarray(i*r.shape[1],(i+1)*r.shape[1])));
   }finally{
     if(scope)try{await device.popErrorScope();}catch{}
     if(b){if(mapped)b.unmap();b.destroy();used-=r.bytes;}reading=false;
   }
 }
 function close(){
   if(closed)return;closed=true;
   for(const r of handles.values()){r.buffer.destroy();used-=r.bytes;}
   for(const r of retired){r.buffer.destroy();used-=r.bytes;}
   handles.clear();retired.clear();gpuCaches.clear();pipelines.clear();device.destroy();
 }
 return {upload,matmul,embedding,tiedLogits,rmsNorm:(h,epsilon)=>activation('rmsnorm',h,null,{epsilon}),swiGLU:(g,u)=>activation('swiglu',g,u),add:(a,b)=>activation('add',a,b),mul:(a,b)=>activation('mul',a,b),rope:(h,heads,offset,theta)=>activation('rope',h,null,{heads,offset,theta}),kvCreate,kvInfo,kvAppend,kvAttention,kvClear,kvFree,flush,isCache:h=>gpuCaches.has(h),read,release,close,isHandle:h=>handles.has(h),info:h=>{const r=get(h);return {dtype:r.dtype,shape:r.shape.slice(),bytes:r.bytes};},stats:()=>({usedBytes:used,maxBytes,handles:handles.size,caches:gpuCaches.size,pending,reading,pipelines:pipelines.size,failure,closed})};
}

// Explicitly run the generated shaders; CPU references are independent of WGSL.
// Correctness-first GPU decoder; the host yields at layer boundaries to bound the queue.
// The caller owns the GPU arena and uploaded weight handles.
export function makeGpuDecoder(gpu,weights,cfg,capacity,{strategy='reference',lanes=8}={}){
 const L=cfg.num_hidden_layers,qh=cfg.num_attention_heads,kh=cfg.num_key_value_heads,hidden=cfg.hidden_size,dim=hidden/qh,eps=cfg.rms_norm_eps,theta=cfg.rope_theta;
 if(![L,qh,kh,hidden,dim,capacity].every(x=>Number.isSafeInteger(x)&&x>0)||L>32||qh>32||qh%kh||dim>256||dim%2||capacity>512||!Number.isFinite(eps)||eps<=0||!Number.isFinite(theta)||theta<1||!Array.isArray(weights)||weights.length!==2+9*L)throw TypeError('GPU decoder configuration');
 const emb=weights[0],gamma=weights[1+9*L],ws=Array.from({length:L},(_,i)=>weights.slice(1+i*9,10+i*9));
 const shape=(h,a,b,dtypes)=>{const r=gpu.info(h);if(r.shape[0]!==a||r.shape[1]!==b||!dtypes.includes(r.dtype))throw TypeError('GPU decoder weight shape or dtype');};
 const vocab=gpu.info(emb).shape[0],ff=gpu.info(ws[0][6]).shape[1],matrixTypes=['F32','BF16','Q8','Q4'];
 shape(emb,vocab,hidden,['F32','BF16']);shape(gamma,1,hidden,['F32']);
 for(const [g1,g2,wq,wk,wv,wo,wg,wu,wd] of ws){
   shape(g1,1,hidden,['F32']);shape(g2,1,hidden,['F32']);
   shape(wq,hidden,hidden,matrixTypes);shape(wk,hidden,kh*dim,matrixTypes);shape(wv,hidden,kh*dim,matrixTypes);shape(wo,hidden,hidden,matrixTypes);
   shape(wg,hidden,ff,matrixTypes);shape(wu,hidden,ff,matrixTypes);shape(wd,ff,hidden,matrixTypes);
 }
 if(!['reference','parallel'].includes(strategy)||![4,8,16,32].includes(lanes))throw RangeError('GPU decoder matrix strategy');
 const mm=(a,b)=>gpu.matmul(a,b,{strategy,lanes});
 const caches=[];
 try{for(let i=0;i<L;i++)caches.push(gpu.kvCreate(kh,capacity,dim));}catch(e){for(const c of caches)gpu.kvFree(c);throw e;}
 let pos=0,busy=false,closed=false,failed=false;
 const ready=()=>{if(closed||busy||failed)throw Error('GPU decoder is closed, busy or requires clear');};
 async function step(id,{isCurrent=()=>true,onLayer=()=>{}}={}){
   ready();if(!Number.isSafeInteger(id)||id<0||id>=vocab||pos>=capacity)throw RangeError('GPU decoder token or capacity');
   busy=true;const owned=new Set();
   const own=h=>{owned.add(h);return h;};
   const free=h=>{gpu.release(h);owned.delete(h);};
   try{
     if(!isCurrent())throw Error('GPU generation cancelled');
     let x=own(gpu.embedding(emb,id));
     for(let i=0;i<L;i++){
       if(!isCurrent())throw Error('GPU generation cancelled');
       const [g1,g2,wq,wk,wv,wo,wg,wu,wd]=ws[i];
       let n=own(gpu.rmsNorm(x,eps)),z=own(gpu.mul(n,g1));free(n);
       let q=own(mm(z,wq)),k=own(mm(z,wk)),v=own(mm(z,wv));free(z);
       const qr=own(gpu.rope(q,qh,pos,theta)),kr=own(gpu.rope(k,kh,pos,theta));free(q);free(k);
       gpu.kvAppend(caches[i],kr,v);free(kr);free(v);
       const a=own(gpu.kvAttention(qr,caches[i],qh));free(qr);
       const p=own(mm(a,wo));free(a);
       const r=own(gpu.add(x,p));free(x);free(p);
       n=own(gpu.rmsNorm(r,eps));z=own(gpu.mul(n,g2));free(n);
       const gate=own(mm(z,wg)),up=own(mm(z,wu));free(z);
       const act=own(gpu.swiGLU(gate,up));free(gate);free(up);
       const down=own(mm(act,wd));free(act);
       x=own(gpu.add(r,down));free(r);free(down);
       await gpu.flush();onLayer(i+1,L);
     }
     if(!isCurrent())throw Error('GPU generation cancelled');
     const n=own(gpu.rmsNorm(x,eps)),z=own(gpu.mul(n,gamma));free(n);free(x);
     const logits=own(gpu.tiedLogits(z,emb));free(z);
     const row=(await gpu.read(logits))[0];free(logits);await gpu.flush();
     pos++;return row;
   }catch(e){failed=true;throw e;}
   finally{for(const h of owned)if(gpu.isHandle(h))try{gpu.release(h);}catch{}busy=false;}
 }
 function clear(){if(closed||busy)throw Error('GPU decoder is closed or busy');for(const c of caches)gpu.kvClear(c);pos=0;failed=false;}
 function close(){if(closed)return;if(busy)throw Error('GPU decoder busy');for(const c of caches)gpu.kvFree(c);closed=true;}
 return {step,clear,close,position:()=>pos};
}

export async function verifyGpuTransformer(device){
 const cpu=createTensorArena({maxBytes:4*1024*1024});
 const gpu=createGpuTensorArena(device,{maxBytes:8*1024*1024});
 const cases=[];
 const f32=value=>{const a=cpu.create(value),b=cpu.cast(a,'F32');cpu.release(a);return b;};
 const upload=h=>gpu.upload(cpu.gpuSnapshot(h));
 const compare=async(name,h,expected,tolerance=3e-5)=>{
   const actual=await gpu.read(h),a=actual.flat(),b=expected.flat(Infinity);
   if(a.length!==b.length)throw Error(name+' output shape mismatch');
   let maxAbsError=0,maxScaledError=0;
   for(let i=0;i<a.length;i++){maxAbsError=Math.max(maxAbsError,Math.abs(a[i]-b[i]));maxScaledError=Math.max(maxScaledError,Math.abs(a[i]-b[i])/Math.max(1,Math.abs(b[i])));}
   if(maxScaledError>tolerance)throw Error(name+' numeric mismatch: '+maxScaledError);
   cases.push({name,passed:true,maxAbsError,maxScaledError,tolerance});gpu.release(h);
 };
 try{
   const a=f32([[1,-2,3,-4,0.5,-0.25],[0,0,0,0,0,0]]),b=f32([[3,2,-1,0,2,1],[-1,1,2,-3,4,-5]]),row=f32([[1,0.5,2,-1,0.25,3]]);
   const ga=upload(a),gb=upload(b),gr=upload(row);
   await compare('RMSNorm',gpu.rmsNorm(ga,1e-5),cpu.json(cpu.rmsNorm(a,1e-5)));
   await compare('SwiGLU',gpu.swiGLU(ga,gb),cpu.json(cpu.swiGLU(a,b)));
   await compare('Residual add',gpu.add(ga,gb),cpu.json(cpu.binary(a,b,'add')));
   await compare('Row scale',gpu.mul(ga,gr),cpu.json(cpu.binary(a,row,'mul')));
   const r=f32([[1,2,3,4,5,6,7,8],[-1,1,-2,2,-3,3,-4,4]]);
   const expectedRope=cpu.mergeHeads(cpu.rope(cpu.splitHeads(r,2),7,10000));
   await compare('Split-half RoPE',gpu.rope(upload(r),2,7,10000),cpu.json(expectedRope));
   const w=f32(Array.from({length:6},(_,i)=>Array.from({length:5},(_,j)=>(i-2*j+1)/7)));
   for(const bits of [0,8,4]){
     const q=bits?cpu.quantize(w,bits):w;
     await compare(bits?'Q'+bits+' matmul':'FP32 matmul',gpu.matmul(ga,upload(q)),cpu.json(cpu.compiledMixedMatmul(a,q)));
   }
   // Odd K/N exercise masked columns, partial reductions and packed tails.
   const ax=f32([Array.from({length:67},(_,i)=>Math.sin(i*0.7))]);
   const aw=f32(Array.from({length:67},(_,i)=>Array.from({length:13},(_,j)=>Math.cos(i*0.3+j)*0.25)));
   const ag=upload(ax);
   for(const bits of [0,8,4]){
     const q=bits?cpu.quantize(aw,bits):aw, gq=upload(q),ref=cpu.json(cpu.compiledMixedMatmul(ax,q));
     for(const lanes of [4,8,16,32]){
       await compare((bits?'Q'+bits:'FP32')+' parallel GEMV '+lanes,gpu.matmul(ag,gq,{strategy:'parallel',lanes}),ref);
     }
     gpu.release(gq);
   }
   gpu.release(ag);
   const table=f32([[1,2,-1,0],[0,2,3,1],[-1,0,2,3]]);
   const state=f32([[1,0,-2,3]]);
   const gt=upload(table),gs=upload(state);
   await compare('FP32 embedding',gpu.embedding(gt,1),cpu.json(cpu.embedding(table,[1])));
   await compare('FP32 tied logits',gpu.tiedLogits(gs,gt),cpu.json(cpu.tiedLogits(state,table)));
   const bf=cpu.importCompact([3,4],'BF16',i=>{const dv=new DataView(new ArrayBuffer(4));dv.setFloat32(0,cpu.json(table)[Math.floor(i/4)][i%4],true);return dv.getUint32(0,true)>>>16;});
   const gbt=upload(bf);
   await compare('BF16 embedding',gpu.embedding(gbt,2),cpu.json(cpu.embedding(bf,[2])));
   await compare('BF16 tied logits',gpu.tiedLogits(gs,gbt),cpu.json(cpu.tiedLogits(state,bf)));
   const gc=gpu.kvCreate(1,3,2),cc=cpu.kvCreate([1,3,2],2,'F32');
   const keys=[[1,0],[0,1],[1,-1]],values=[[2,-1],[0,3],[-2,4]],queries=[[1,2,-1,0.5],[0,1,1,1],[2,1,-2,2]];
   for(let t=0;t<3;t++){
     const k=f32([keys[t]]),v=f32([values[t]]),q=f32([queries[t]]);
     const gk=upload(k),gv=upload(v),gq=upload(q);
     gpu.kvAppend(gc,gk,gv);cpu.kvAppend(cc,cpu.splitHeads(k,1),cpu.splitHeads(v,1));
     const ref=cpu.mergeHeads(cpu.kvAttention(cpu.splitHeads(q,2),cc));
     await compare('GQA cache length '+(t+1),gpu.kvAttention(gq,gc,2),cpu.json(ref));
     gpu.release(gk);gpu.release(gv);gpu.release(gq);
   }
   gpu.kvClear(gc);if(gpu.kvInfo(gc).length!==0)throw Error('cache clear failed');
   gpu.kvFree(gc);await gpu.flush();
   // One small full decoder block, using independent CPU tensor operations as reference.
   const emb=f32([[1,0,2,-1],[0.2,0.3,-1,2],[-1,1,0.5,0.2]]);
   const gamma=f32([[1,1,1,1]]),scale=f32([[1,0.8,1.1,0.9]]);
   const matrix=(a,b)=>f32(Array.from({length:a},(_,i)=>Array.from({length:b},(_,j)=>Math.sin((i+1)*3+(j+1)*7)*0.15)));
   const wq=matrix(4,4),wk=matrix(4,2),wv=matrix(4,2),wo=matrix(4,4),wg=matrix(4,6),wu=matrix(4,6),wd=matrix(6,4);
   const weights=[emb,scale,scale,wq,wk,wv,wo,wg,wu,wd,gamma],gw=weights.map(upload);
   await gpu.flush();
   const decoder=makeGpuDecoder(gpu,gw,{num_hidden_layers:1,num_attention_heads:2,num_key_value_heads:1,hidden_size:4,rms_norm_eps:1e-5,rope_theta:10000},3);
   const cache=cpu.kvCreate([1,3,2],2,'F32'),norm=(x,g)=>cpu.binary(cpu.rmsNorm(x,1e-5),g,'mul'),mm=(x,w)=>cpu.compiledMixedMatmul(x,w);
   for(let id=0;id<2;id++){
     const x=cpu.embedding(emb,[id]),z=norm(x,scale);
     const q=cpu.rope(cpu.splitHeads(mm(z,wq),2),id,10000),k=cpu.rope(cpu.splitHeads(mm(z,wk),1),id,10000),v=cpu.splitHeads(mm(z,wv),1);
     cpu.kvAppend(cache,k,v);
     const r=cpu.binary(x,mm(cpu.mergeHeads(cpu.kvAttention(q,cache)),wo),'add');
     const n=norm(r,scale),act=cpu.swiGLU(mm(n,wg),mm(n,wu)),out=cpu.binary(r,mm(act,wd),'add');
     const expected=cpu.json(cpu.tiedLogits(norm(out,gamma),emb))[0],actual=await decoder.step(id);
     const maxAbsError=Math.max(...actual.map((x,i)=>Math.abs(x-expected[i]))),maxScaledError=Math.max(...actual.map((x,i)=>Math.abs(x-expected[i])/Math.max(1,Math.abs(expected[i]))));
     if(maxScaledError>3e-5)throw Error('GPU decoder numeric mismatch: '+maxScaledError);
     cases.push({name:'Full tiny decoder token '+id,passed:true,maxAbsError,maxScaledError,tolerance:3e-5});
   }
   decoder.clear();if(decoder.position()!==0)throw Error('decoder clear failed');decoder.close();await gpu.flush();
   return {passed:true,cases,caseCount:cases.length};
 }finally{cpu.reset();gpu.close();}
}

export function createTensorArena({maxBytes=16*1024*1024,maxHandles=256,charge=()=>{},largeHostArena=false}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<65536||maxBytes%65536||maxBytes>(largeHostArena===true?768:256)*1024*1024||!Number.isSafeInteger(maxHandles)||maxHandles<1||maxHandles>4096)throw RangeError('invalid tensor limits');
 let memory=null,blocks=[],handles=new Map(),caches=new Map(),used=0;
 const ensure=()=>memory??=new WebAssembly.Memory({initial:0,maximum:maxBytes/65536});
 const checked=n=>{if(typeof n!=='number'||!Number.isFinite(n)||(Number.isInteger(n)&&!Number.isSafeInteger(n)))throw RangeError('tensor requires finite safe numeric values');return n;};
 const shapeSize=(s,limit=maxBytes/8)=>{if(!Array.isArray(s)||!s.length||s.length>8||!s.every(n=>Number.isSafeInteger(n)&&n>0))throw TypeError('positive tensor dimensions required');let n=1;for(const d of s){n*=d;if(n>limit)throw RangeError('tensor size limit');}return n;};
 const raw=h=>{const r=handles.get(h);if(!r)throw TypeError('invalid or released tensor handle');return r;};
 const get=h=>{const r=raw(h);if(r.dtype!=='F64')throw TypeError('operation requires F64 tensor; use cast or mixedmatmul');return r;};
 const activation=h=>{const r=raw(h);if(!['F32','F64'].includes(r.dtype))throw TypeError('operation requires F32 or F64 activation');return r;};
 const sameActivation=(...rs)=>{if(rs.some(r=>r.dtype!==rs[0].dtype))throw TypeError('activation dtype mismatch');return rs[0].dtype;};
 const activationSize=(shape,dtype)=>shapeSize(shape,maxBytes/(dtype==='F32'?4:8));
 function putActivation(r,v,i,x){if(r.dtype==='F32')v.setFloat32(4*i,float32(x),true);else v.setFloat64(8*i,checked(x),true);}
 function allocate(shape,dtype='F64'){
   const width={F64:8,F32:4,F16:2,BF16:2,Q8:1,Q4:0.5}[dtype];
   if(!width)throw TypeError('unsupported arena dtype');
   const n=shapeSize(shape,maxBytes/width),quant=dtype==='Q8'||dtype==='Q4';
   if(quant&&shape.length!==2)throw TypeError('quantized tensor requires rank two');
   const scaleOffset=quant?Math.ceil(Math.ceil(n*width)/4)*4:0;
   const bytes=Math.ceil((quant?scaleOffset+4*shape[1]:n*width)/8)*8;
   if(handles.size>=maxHandles)throw RangeError('tensor handle limit');
   let offset=0;for(const b of blocks){if(b.offset-offset>=bytes)break;offset=b.offset+b.bytes;}
   if(offset+bytes>maxBytes)throw RangeError('tensor memory limit');
   const mem=ensure(),pages=Math.ceil((offset+bytes)/65536);if(pages>mem.buffer.byteLength/65536)mem.grow(pages-mem.buffer.byteLength/65536);
   const block={offset,bytes,refs:1};blocks.push(block);blocks.sort((a,b)=>a.offset-b.offset);used+=bytes;
   const h=Object.freeze(Object.create(null));handles.set(h,{block,shape:shape.slice(),n,dtype,scaleOffset});return h;
 }
 function release(h){const r=raw(h);handles.delete(h);if(--r.block.refs===0){blocks=blocks.filter(b=>b!==r.block);used-=r.block.bytes;}return null;}
 const view=r=>new DataView(ensure().buffer,r.block.offset,r.block.bytes);
 function valueAt(r,v,i){
   switch(r.dtype){
     case 'F64':return v.getFloat64(8*i,true);
     case 'F32':return v.getFloat32(4*i,true);
     case 'F16':case 'BF16':return decodeHalf(v.getUint16(2*i,true),r.dtype);
     case 'Q8':return v.getInt8(i)*v.getFloat32(r.scaleOffset+4*(i%r.shape[1]),true);
     case 'Q4':{const q=(v.getUint8(Math.floor(i/2))>>>((i%2)*4))&15;return (q>=8?q-16:q)*v.getFloat32(r.scaleOffset+4*(i%r.shape[1]),true);}
   }
 }
 function create(data){
   const dims=[];let count=0;
   function inspect(x,depth){
     if(depth>8)throw RangeError('tensor rank limit');
     if(Array.isArray(x)){if(!x.length||depth>=8)throw TypeError('nonempty rectangular tensor required');if(dims[depth]===undefined)dims[depth]=x.length;if(dims[depth]!==x.length)throw TypeError('ragged tensor');for(const v of x)inspect(v,depth+1);}
     else{if(dims.length!==depth)throw TypeError('ragged tensor');checked(x);if(++count>maxBytes/8)throw RangeError('tensor size limit');}
   }
   inspect(data,0);if(shapeSize(dims)!==count)throw TypeError('ragged tensor');charge(count);
   const h=allocate(dims),v=view(get(h));let i=0;
   function write(x){if(Array.isArray(x))for(const y of x)write(y);else v.setFloat64(8*i++,x,true);}
   write(data);return h;
 }
 function json(h){const r=raw(h);charge(r.n);const v=view(r);let i=0;const nest=d=>Array.from({length:r.shape[d]},()=>d===r.shape.length-1?valueAt(r,v,i++):nest(d+1));return nest(0);}
 function reshape(h,shape){const r=get(h);if(shapeSize(shape)!==r.n)throw TypeError('reshape size mismatch');if(handles.size>=maxHandles)throw RangeError('tensor handle limit');const out=Object.freeze(Object.create(null));r.block.refs++;handles.set(out,{block:r.block,shape:shape.slice(),n:r.n,dtype:r.dtype,scaleOffset:0});return out;}
 function matmul(a,b){const x=get(a),y=get(b);if(x.shape.length!==2||y.shape.length!==2||x.shape[1]!==y.shape[0])throw TypeError('incompatible matrices');const [m,k]=x.shape,n=y.shape[1];charge(2*m*k*n+m*n);
   const kernel=compileMatrixMultiply(m,k,n,{shared:true}).instantiate(ensure());const h=allocate([m,n]);
   try{kernel(x.block.offset,y.block.offset,get(h).block.offset);return h;}catch(e){release(h);throw e;}
 }
 function mapCompiled(h,lambda,guard=()=>{}){
   const r=get(h);let binder='@__tensor_input';while(JSON.stringify(lambda).includes(binder))binder+='_';
   const c=compileWasm(['@function',[binder],['@map',lambda,binder]],{inputLength:r.n,sharedInput:true,simd:false});
   guard(c.dependencies);charge(c.maxSteps);
   const kernel=new WebAssembly.Instance(new WebAssembly.Module(c.binary),{env:{memory:ensure()}}).exports.run;
   const out=allocate(r.shape);try{kernel(r.block.offset,get(out).block.offset);return out;}catch(e){release(out);throw e;}
 }
 function reduceCompiled(h,operator,initial){const r=get(h);checked(initial);charge(2*r.n);return compileTensorReduction(r.n,operator).instantiate(ensure())(r.block.offset,initial);}
 function transform(h,fn){const r=get(h);charge(r.n);const out=allocate(r.shape);try{for(let i=0;i<r.n;i++){const value=checked(fn(view(r).getFloat64(i*8,true)));view(get(out)).setFloat64(i*8,value,true);}return out;}catch(e){release(out);throw e;}}
 function transpose(h){const r=get(h);if(r.shape.length!==2)throw TypeError('transpose requires rank two');const [m,n]=r.shape;charge(r.n);const out=allocate([n,m]),src=view(r),dst=view(get(out));for(let i=0;i<m;i++)for(let j=0;j<n;j++)dst.setFloat64((j*m+i)*8,src.getFloat64((i*n+j)*8,true),true);return out;}
 function binary(a,b,operator){
   const x=activation(a),y=activation(b),dtype=sameActivation(x,y),rank=Math.max(x.shape.length,y.shape.length);
   const sx=[...Array(rank-x.shape.length).fill(1),...x.shape],sy=[...Array(rank-y.shape.length).fill(1),...y.shape];
   const shape=sx.map((d,i)=>{if(d!==sy[i]&&d!==1&&sy[i]!==1)throw TypeError('incompatible broadcast shapes');return Math.max(d,sy[i]);});
   const n=activationSize(shape,dtype);
   const op=new Map([['add',(a,b)=>a+b],['sub',(a,b)=>a-b],['mul',(a,b)=>a*b],['div',(a,b)=>a/b]]).get(operator);
   if(!op)throw TypeError('unsupported tensor binary operation');
   charge(n*(rank+2));
   const h=allocate(shape,dtype),z=activation(h);
   try{
     const xv=view(x),yv=view(y),zv=view(z);
     const strides=s=>{let p=1;return s.map(()=>0).map((_,i)=>{const j=s.length-1-i,v=s[j]===1?0:p;p*=s[j];return v;}).reverse();};
     const xs=strides(sx),ys=strides(sy);
     for(let i=0;i<n;i++){
       let t=i,ix=0,iy=0;
       for(let d=rank-1;d>=0;d--){const c=t%shape[d];t=Math.floor(t/shape[d]);ix+=c*xs[d];iy+=c*ys[d];}
       putActivation(z,zv,i,op(valueAt(x,xv,ix),valueAt(y,yv,iy)));
     }
     return h;
   }catch(e){release(h);throw e;}
 }
 function softmax(h){
   const r=activation(h),width=r.shape.at(-1);charge(5*r.n);
   const out=allocate(r.shape,r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let base=0;base<r.n;base+=width){
       let max=-Infinity,sum=0;
       for(let j=0;j<width;j++)max=Math.max(max,valueAt(r,src,base+j));
       for(let j=0;j<width;j++)sum+=Math.exp(valueAt(r,src,base+j)-max);
       for(let j=0;j<width;j++)putActivation(o,dst,base+j,Math.exp(valueAt(r,src,base+j)-max)/sum);
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function layerNorm(h,epsilon){
   const r=activation(h),width=r.shape.at(-1);
   if(typeof epsilon!=='number'||!Number.isFinite(epsilon)||epsilon<=0)throw TypeError('positive finite epsilon required');
   charge(6*r.n);const out=allocate(r.shape,r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let base=0;base<r.n;base+=width){
       // Welford population variance, avoiding cancellation of E[x²]-E[x]².
       let mean=0,m2=0;
       for(let j=0;j<width;j++){const x=valueAt(r,src,base+j),delta=x-mean;mean+=delta/(j+1);m2+=delta*(x-mean);}
       const inv=1/Math.sqrt(Math.max(0,m2/width)+epsilon);
       for(let j=0;j<width;j++)putActivation(o,dst,base+j,(valueAt(r,src,base+j)-mean)*inv);
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function batchMatmul(a,b){
   const x=get(a),y=get(b);
   if(x.shape.length<2||y.shape.length<2)throw TypeError('batchmatmul requires rank two or higher');
   const [m,k]=x.shape.slice(-2),[ky,n]=y.shape.slice(-2);
   if(k!==ky)throw TypeError('incompatible matrices');
   const rank=Math.max(x.shape.length,y.shape.length)-2;
   const sx=[...Array(rank-x.shape.length+2).fill(1),...x.shape.slice(0,-2)];
   const sy=[...Array(rank-y.shape.length+2).fill(1),...y.shape.slice(0,-2)];
   const prefix=sx.map((d,i)=>{if(d!==sy[i]&&d!==1&&sy[i]!==1)throw TypeError('incompatible batch dimensions');return Math.max(d,sy[i]);});
   const shape=[...prefix,m,n],count=shapeSize(shape)/(m*n);
   if(count*m*k*n>10000000)throw RangeError('batched matrix work limit');
   charge(count*(2*m*k*n+m*n+rank*4+1));
   const kernel=compileMatrixMultiply(m,k,n,{shared:true}).instantiate(ensure());
   const out=allocate(shape);
   try{
     const z=get(out);
     for(let i=0;i<count;i++){
       let t=i,ix=0,iy=0,px=1,py=1;
       for(let d=rank-1;d>=0;d--){
         const c=t%prefix[d];t=Math.floor(t/prefix[d]);
         if(sx[d]!==1)ix+=c*px;
         if(sy[d]!==1)iy+=c*py;
         px*=sx[d];py*=sy[d];
       }
       kernel(x.block.offset+8*ix*m*k,y.block.offset+8*iy*k*n,z.block.offset+8*i*m*n);
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function splitHeads(h,heads){
   const r=activation(h);
   if(![2,3].includes(r.shape.length)||!Number.isSafeInteger(heads)||heads<1||r.shape.at(-1)%heads!==0)throw TypeError('invalid head count or tensor shape');
   const prefix=r.shape.slice(0,-2),[seq,width]=r.shape.slice(-2),dim=width/heads,batches=prefix[0]??1;
   charge(2*r.n);const out=allocate([...prefix,heads,seq,dim],r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let b=0;b<batches;b++)for(let t=0;t<seq;t++)for(let j=0;j<heads;j++)for(let d=0;d<dim;d++)
       putActivation(o,dst,((b*heads+j)*seq+t)*dim+d,valueAt(r,src,(b*seq+t)*width+j*dim+d));
     return out;
   }catch(e){release(out);throw e;}
 }
 function mergeHeads(h){
   const r=activation(h);
   if(![3,4].includes(r.shape.length))throw TypeError('mergeheads requires rank three or four');
   const prefix=r.shape.slice(0,-3),[heads,seq,dim]=r.shape.slice(-3),width=heads*dim,batches=prefix[0]??1;
   charge(2*r.n);const out=allocate([...prefix,seq,width],r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let b=0;b<batches;b++)for(let t=0;t<seq;t++)for(let j=0;j<heads;j++)for(let d=0;d<dim;d++)
       putActivation(o,dst,(b*seq+t)*width+j*dim+d,valueAt(r,src,((b*heads+j)*seq+t)*dim+d));
     return out;
   }catch(e){release(out);throw e;}
 }
 function attention(q,k,v,causal=false,multi=false,grouped=false){
   return attentionRecords(activation(q),activation(k),activation(v),causal,multi,grouped);
 }
 function attentionRecords(a,b,c,causal,multi,grouped,activeKeys=null,offset=null,trace=null){
   const dtype=sameActivation(a,b,c),rank=a.shape.length,prefix=a.shape.slice(0,-2);
   if(!(multi?[3,4].includes(rank):rank===2)||[b,c].some(r=>r.shape.length!==rank)||a.shape.at(-1)!==b.shape.at(-1)||b.shape.at(-2)!==c.shape.at(-2))throw TypeError('incompatible attention shapes');
   const hq=multi?a.shape.at(-3):1,hkv=multi?b.shape.at(-3):1;
   if((grouped? hq%hkv!==0 : hq!==hkv)|| (multi&&c.shape.at(-3)!==hkv)|| (rank===4&&(a.shape[0]!==b.shape[0]||a.shape[0]!==c.shape[0])))throw TypeError('incompatible attention heads or batches');
   const [nq,dk]=a.shape.slice(-2),capacity=b.shape.at(-2),nk=activeKeys??capacity,dv=c.shape.at(-1);
   const count=prefix.reduce((p,d)=>p*d,1),shape=[...prefix,nq,dv],group=hq/hkv;
   activationSize(shape,dtype);
   if(causal&&offset===null&&nq!==nk)throw TypeError('causal attention requires equal query and key lengths');
   const start=offset??0;
   // Charge before allocation; count full rectangular work even for a causal mask.
   charge(count*(nq*nk*(2*dk+2*dv+8)+nq*dv+nk));
   let scratch,out;
   try{
     scratch=allocate([nk]);out=allocate(shape,dtype);
     // Acquire views after all allocations, since memory.grow detaches old views.
     const qv=view(a),kv=view(b),vv=view(c),row=view(get(scratch)),o=activation(out),dst=view(o);
     const scale=1/Math.sqrt(dk);
     for(let h=0;h<count;h++)for(let i=0;i<nq;i++){
       const kh=Math.floor(h/hq)*hkv+Math.floor((h%hq)/group);
       const limit=causal?start+i+1:nk;
       let max=-Infinity,sum=0;
       for(let j=0;j<limit;j++){
         let dot=0;
         for(let d=0;d<dk;d++)dot=checked(dot+checked(valueAt(a,qv,(h*nq+i)*dk+d)*valueAt(b,kv,(kh*capacity+j)*dk+d)));
         const score=checked(dot*scale);
         row.setFloat64(8*j,score,true);max=Math.max(max,score);
       }
       for(let j=0;j<limit;j++){
         const w=Math.exp(row.getFloat64(8*j,true)-max);
         row.setFloat64(8*j,w,true);sum+=w;
       }
       if(trace){
         const probabilities=Array.from({length:limit},(_,j)=>row.getFloat64(8*j,true)/sum);
         let entropyBits=0,peak=0;for(let j=0;j<limit;j++){const p=probabilities[j];if(p>0)entropyBits-=p*Math.log2(p);if(p>probabilities[peak])peak=j;}
         trace.push({head:h,query:i,keyCount:limit,entropyBits,peakKey:peak,peakProbability:probabilities[peak],probabilities});
       }
       for(let d=0;d<dv;d++){
         let acc=0;
         for(let j=0;j<limit;j++)acc=checked(acc+checked((row.getFloat64(8*j,true)/sum)*valueAt(c,vv,(kh*capacity+j)*dv+d)));
         putActivation(o,dst,(h*nq+i)*dv+d,acc);
       }
     }
     return out;
   }catch(e){if(out)release(out);throw e;}
   finally{if(scratch)release(scratch);}
 }
 function rmsNorm(h,epsilon){
   const r=activation(h),width=r.shape.at(-1);
   if(typeof epsilon!=='number'||!Number.isFinite(epsilon)||epsilon<=0)throw TypeError('positive finite epsilon required');
   charge(8*r.n);const out=allocate(r.shape,r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o),rootEps=Math.sqrt(epsilon);
     for(let base=0;base<r.n;base+=width){
       let scale=rootEps,sum=0;
       for(let j=0;j<width;j++)scale=Math.max(scale,Math.abs(valueAt(r,src,base+j)));
       for(let j=0;j<width;j++){const v=valueAt(r,src,base+j)/scale;sum+=v*v;}
       const e=rootEps/scale,denom=Math.sqrt(sum/width+e*e);
       for(let j=0;j<width;j++){const p=base+j;putActivation(o,dst,p,(valueAt(r,src,p)/scale)/denom);}
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function rope(h,offset,theta){
   const r=activation(h),rank=r.shape.length;
   if(![2,3,4].includes(rank))throw TypeError('rope requires rank two, three or four');
   const [seq,dim]=r.shape.slice(-2),half=dim/2,groups=r.n/(seq*dim);
   if(dim%2!==0)throw TypeError('rope requires even feature dimension');
   if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(offset+(seq-1)))throw RangeError('invalid rope position offset');
   if(typeof theta!=='number'||!Number.isFinite(theta)||theta<1)throw RangeError('rope theta must be finite and at least one');
   charge(12*r.n);const out=allocate(r.shape,r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     // Split-half convention: dimensions j and j+D/2 form a rotation pair.
     for(let j=0;j<half;j++){
       const freq=Math.pow(theta,-j/half);
       for(let t=0;t<seq;t++){
         const angle=(offset+t)*freq,cos=Math.cos(angle),sin=Math.sin(angle);
         for(let g=0;g<groups;g++){
           const p=(g*seq+t)*dim+j,q=p+half;
           const x=valueAt(r,src,p),y=valueAt(r,src,q);
           putActivation(o,dst,p,x*cos-y*sin);
           putActivation(o,dst,q,x*sin+y*cos);
         }
       }
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 // Stable sigmoid for either sign; never evaluate exp of a large positive input.
 function siluValue(x){if(x>=0)return x/(1+Math.exp(-x));const e=Math.exp(x);return x*e/(1+e);}
 function silu(h){
   const r=activation(h);charge(5*r.n);const out=allocate(r.shape,r.dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let i=0;i<r.n;i++)putActivation(o,dst,i,siluValue(valueAt(r,src,i)));
     return out;
   }catch(e){release(out);throw e;}
 }
 function swiGLU(gate,up){
   const g=activation(gate),u=activation(up),dtype=sameActivation(g,u);
   if(g.shape.length!==u.shape.length||g.shape.some((d,i)=>d!==u.shape[i]))throw TypeError('swiglu requires identical projected shapes');
   charge(7*g.n);const out=allocate(g.shape,dtype),o=activation(out);
   try{
     const gv=view(g),uv=view(u),dst=view(o);
     for(let i=0;i<g.n;i++){putActivation(o,dst,i,checked(siluValue(valueAt(g,gv,i)))*valueAt(u,uv,i));}
     return out;
   }catch(e){release(out);throw e;}
 }
 function cacheGet(h){const r=caches.get(h);if(!r)throw TypeError('invalid or released KV cache');return r;}
 function kvCreate(keyShape,valueDim,dtype='F64'){
   if(!['F32','F64'].includes(dtype))throw TypeError('KV cache dtype must be F32 or F64');
   if(!Array.isArray(keyShape)||![3,4].includes(keyShape.length))throw TypeError('KV cache requires [H,C,D] or [B,H,C,D]');
   const keySize=activationSize(keyShape,dtype),valueShape=[...keyShape.slice(0,-1),valueDim],valueSize=activationSize(valueShape,dtype);
   charge(keySize+valueSize);
   let k,v;
   try{
     k=allocate(keyShape,dtype);v=allocate(valueShape,dtype);
     const h=Object.freeze(Object.create(null));caches.set(h,{k,v,length:0});return h;
   }catch(e){if(v)release(v);if(k)release(k);throw e;}
 }
 function kvInfo(h){
   const r=cacheGet(h),ks=activation(r.k).shape,vs=activation(r.v).shape;
   return {length:r.length,capacity:ks.at(-2),keyShape:ks.slice(),valueShape:vs.slice()};
 }
 function kvAppend(h,k,v){
   const r=cacheGet(h),a=activation(k),b=activation(v),x=activation(r.k),y=activation(r.v),rank=x.shape.length;
   const bytes=sameActivation(a,b,x,y)==='F32'?4:8;
   const seq=a.shape.at(-2),capacity=x.shape.at(-2),dk=x.shape.at(-1),dv=y.shape.at(-1);
   if(a.shape.length!==rank||b.shape.length!==rank||a.shape.at(-1)!==dk||b.shape.at(-1)!==dv||b.shape.at(-2)!==seq||x.shape.slice(0,-2).some((d,i)=>a.shape[i]!==d||b.shape[i]!==d))throw TypeError('incompatible KV append shapes');
   if(r.length+seq>capacity)throw RangeError('KV cache capacity exceeded');
   charge(2*(a.n+b.n));
   const mem=ensure().buffer,groups=x.n/(capacity*dk);
   // No allocation or external callback during the copy. Source handles cannot alias private cache storage.
   for(let g=0;g<groups;g++){
     new Uint8Array(mem,x.block.offset+bytes*(g*capacity+r.length)*dk,bytes*seq*dk).set(new Uint8Array(mem,a.block.offset+bytes*g*seq*dk,bytes*seq*dk));
     new Uint8Array(mem,y.block.offset+bytes*(g*capacity+r.length)*dv,bytes*seq*dv).set(new Uint8Array(mem,b.block.offset+bytes*g*seq*dv,bytes*seq*dv));
   }
   r.length+=seq;return r.length;
 }
 function kvClear(h){cacheGet(h).length=0;return null;}
 function kvFree(h){const r=cacheGet(h);caches.delete(h);release(r.k);release(r.v);return null;}
 let traceAttention=false,lastAttention=null;
 function setAttentionTrace(enabled){traceAttention=!!enabled;lastAttention=null;}
 function takeAttentionTrace(){const trace=lastAttention;lastAttention=null;return trace;}
 function kvAttention(q,h){
   const r=cacheGet(h),a=activation(q),nq=a.shape.at(-2);
   if(!r.length||!nq||nq>r.length)throw RangeError('KV cache requires a nonempty appended query suffix');
   const trace=traceAttention&&a.shape.length===3&&nq===1&&r.length<=512&&a.shape[0]<=32?[]:null;
   const out=attentionRecords(a,activation(r.k),activation(r.v),true,true,true,r.length,r.length-nq,trace);lastAttention=trace;return out;
 }
 function embedding(h,ids){
   const r=raw(h);
   if(!['F32','F64','BF16'].includes(r.dtype))throw TypeError('embedding requires F32, F64 or BF16 table');
   const dtype=r.dtype==='BF16'?'F32':r.dtype;
   if(r.shape.length!==2||!Array.isArray(ids)||!ids.length||ids.length>maxBytes/8||!ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<r.shape[0]))throw TypeError('embedding requires rank-two table and valid token IDs');
   const width=r.shape[1],shape=[ids.length,width],n=activationSize(shape,dtype);
   charge(n+ids.length);const out=allocate(shape,dtype),o=activation(out);
   try{
     const src=view(r),dst=view(o);
     for(let i=0;i<ids.length;i++)for(let j=0;j<width;j++)putActivation(o,dst,i*width+j,valueAt(r,src,ids[i]*width+j));
     return out;
   }catch(e){release(out);throw e;}
 }
 function lastArgmax(h){
   const r=activation(h);
   if(r.shape.length!==2)throw TypeError('lastargmax requires rank-two logits');
   const width=r.shape[1],base=r.n-width;charge(width);
   const src=view(r);let best=0,max=-Infinity;
   for(let j=0;j<width;j++){const v=checked(valueAt(r,src,base+j));if(v>max){best=j;max=v;}}
   return best;
 }
 function importNumeric(shape,read){
   const n=shapeSize(shape);
   if(typeof read!=='function')throw TypeError('numeric import reader required');
   charge(3*n);const out=allocate(shape);
   try{
     const dst=view(get(out));
     for(let i=0;i<n;i++)dst.setFloat64(8*i,checked(read(i)),true);
     return out;
   }catch(e){release(out);throw e;}
 }
 function float32(x){return checked(Math.fround(checked(x)));}
 function quantize(h,bits){
   const r=raw(h);
   if(r.shape.length!==2||![4,8].includes(bits))throw TypeError('quantize requires rank-two weights and 4 or 8 bits');
   const [k,n]=r.shape,qmax=bits===4?7:127,dtype=bits===4?'Q4':'Q8';
   charge(8*r.n+n);const out=allocate(r.shape,dtype);
   try{
     const src=view(r),o=raw(out),dst=view(o);
     for(let j=0;j<n;j++){
       let max=0;for(let p=0;p<k;p++)max=Math.max(max,Math.abs(valueAt(r,src,p*n+j)));
       const scale=max===0?1:float32(max/qmax);
       if(scale===0)throw RangeError('quantization scale underflow');
       dst.setFloat32(o.scaleOffset+4*j,scale,true);
       for(let p=0;p<k;p++){
         const i=p*n+j,q=Math.max(-qmax,Math.min(qmax,Math.round(valueAt(r,src,i)/scale)));
         if(bits===8)dst.setInt8(i,q);
         else{const shift=(i%2)*4,at=Math.floor(i/2);dst.setUint8(at,(dst.getUint8(at)&~(15<<shift))|((q&15)<<shift));}
       }
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function importQuantized(shape,bits,read){
   if(!Array.isArray(shape)||shape.length!==2||![4,8].includes(bits)||typeof read!=='function')throw TypeError('quantized import requires rank-two weights');
   const count=shapeSize(shape,maxBytes/(bits/8)),[k,n]=shape,qmax=bits===4?7:127;
   charge(8*count+n);const out=allocate(shape,bits===4?'Q4':'Q8');
   try{
     const o=raw(out),dst=view(o);
     for(let j=0;j<n;j++){
       let max=0;for(let p=0;p<k;p++)max=Math.max(max,Math.abs(checked(read(p*n+j))));
       const scale=max===0?1:float32(max/qmax);
       if(scale===0)throw RangeError('quantization scale underflow');
       dst.setFloat32(o.scaleOffset+4*j,scale,true);
       for(let p=0;p<k;p++){
         const i=p*n+j,q=Math.max(-qmax,Math.min(qmax,Math.round(checked(read(i))/scale)));
         if(bits===8)dst.setInt8(i,q);
         else{const shift=(i%2)*4,at=Math.floor(i/2);dst.setUint8(at,(dst.getUint8(at)&~(15<<shift))|((q&15)<<shift));}
       }
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function cast(h,dtype){
   const r=raw(h);
   if(!['F32','F64'].includes(dtype))throw TypeError('cast supports F32 or F64');
   charge(3*r.n);const out=allocate(r.shape,dtype);
   try{
     const src=view(r),dst=view(raw(out));
     for(let i=0;i<r.n;i++){const x=valueAt(r,src,i);if(dtype==='F32')dst.setFloat32(4*i,float32(x),true);else dst.setFloat64(8*i,checked(x),true);}
     return out;
   }catch(e){release(out);throw e;}
 }
 function importCompact(shape,dtype,read){
   if(!['F32','F16','BF16'].includes(dtype)||typeof read!=='function')throw TypeError('unsupported compact import dtype');
   const n=shapeSize(shape,maxBytes/(dtype==='F32'?4:2));charge(3*n);
   const out=allocate(shape,dtype);
   try{
     const dst=view(raw(out));
     for(let i=0;i<n;i++){
       const x=read(i);if(dtype==='F32')dst.setFloat32(4*i,float32(x),true);
       else{checked(decodeHalf(x,dtype));dst.setUint16(2*i,x,true);}
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 function mixedMatmul(a,b){
   const x=raw(a),y=raw(b);
   if(x.dtype!=='F32'||!['F32','F16','BF16','Q8','Q4'].includes(y.dtype)||x.shape.length!==2||y.shape.length!==2||x.shape[1]!==y.shape[0])throw TypeError('mixedmatmul requires F32 activations and compatible compact rank-two weights');
   const [m,k]=x.shape,n=y.shape[1],work=m*k*n;
   if(!Number.isSafeInteger(work)||work>20000000)throw RangeError('mixed matrix work limit');
   charge(6*work+m*n);const out=allocate([m,n],'F32');
   try{
     const xv=view(x),yv=view(y),zv=view(raw(out)),tile=new Float32Array(16);
     for(let i=0;i<m;i++)for(let j0=0;j0<n;j0+=16){
       const width=Math.min(16,n-j0);tile.fill(0);
       for(let p=0;p<k;p++){
         const av=xv.getFloat32(4*(i*k+p),true);
         for(let j=0;j<width;j++)tile[j]=float32(tile[j]+float32(av*float32(valueAt(y,yv,p*n+j0+j))));
       }
       for(let j=0;j<width;j++)zv.setFloat32(4*(i*n+j0+j),tile[j],true);
     }
     return out;
   }catch(e){release(out);throw e;}
 }
 // Bounded per-session cache: kernels close over the current arena memory only.
 const mixedKernels=new Map();
 function compiledMixedMatmul(a,b,simd=true){
   const x=raw(a),y=raw(b);
   if(typeof simd!=='boolean'||x.dtype!=='F32'||!['F32','F16','BF16','Q8','Q4'].includes(y.dtype)||x.shape.length!==2||y.shape.length!==2||x.shape[1]!==y.shape[0])throw TypeError('mixedmatmul requires F32 activations and compatible compact rank-two weights');
   // FP16 retains the reference decoder until a native half conversion kernel exists.
   if(y.dtype==='F16')return mixedMatmul(a,b);
   const [m,k]=x.shape,n=y.shape[1],work=m*k*n;
   if(!Number.isSafeInteger(work)||work>20000000)throw RangeError('mixed matrix work limit');
   charge(6*work+m*n);
   const key=[m,k,n,y.dtype,simd].join(':');
   let run=mixedKernels.get(key);
   if(!run){
     let code=compileMixedMatrix(m,k,n,y.dtype,{simd});
     if(!WebAssembly.validate(code.binary)&&code.simd)code=compileMixedMatrix(m,k,n,y.dtype,{simd:false});
     run=code.instantiate(ensure());
     if(mixedKernels.size>=32)mixedKernels.delete(mixedKernels.keys().next().value);
     mixedKernels.set(key,run);
   }
   const out=allocate([m,n],'F32');
   try{
     run(x.block.offset,y.block.offset,raw(out).block.offset,y.block.offset+y.scaleOffset);
     return out;
   }catch(e){release(out);throw e;}
 }
 function tiedLogits(h,table){
   const x=raw(h),w=raw(table);
   if(x.dtype!=='F32'||!['F32','BF16'].includes(w.dtype)||x.shape.length!==2||w.shape.length!==2||x.shape[1]!==w.shape[1])throw TypeError('tiedlogits requires F32 [tokens,hidden] and F32/BF16 [vocab,hidden]');
   const [n,k]=w.shape,work=n*k;
   if(!Number.isSafeInteger(work)||work>32000000)throw RangeError('tied logits work limit');
   charge(6*work+n);
   const key='tied:'+k+':'+n+':'+w.dtype;let run=mixedKernels.get(key);
   if(!run){
     let code=compileMixedMatrix(1,k,n,w.dtype,{transposed:true});
     if(!WebAssembly.validate(code.binary)&&code.simd)code=compileMixedMatrix(1,k,n,w.dtype,{transposed:true,simd:false});
     run=code.instantiate(ensure());
     if(mixedKernels.size>=32)mixedKernels.delete(mixedKernels.keys().next().value);
     mixedKernels.set(key,run);
   }
   const out=allocate([1,n],'F32');
   try{run(x.block.offset+4*(x.n-k),w.block.offset,raw(out).block.offset,0);return out;}
   catch(e){release(out);throw e;}
 }
 function cachePosition(list){
   if(!Array.isArray(list)||!list.length||list.length>128)throw TypeError('cache list required');
   const unique=new Set(list);if(unique.size!==list.length)throw TypeError('duplicate layer cache');
   const info=list.map(kvInfo),pos=info[0].length;
   if(info.some(x=>x.length!==pos))throw RangeError('layer cache positions differ; reset decoder');
   if(info.some(x=>x.capacity<=pos))throw RangeError('decoder context capacity exceeded');
   return pos;
 }
 function gpuSnapshot(h){
   const r=raw(h);
   if(!(r.shape.length===2||r.shape.length===1&&r.dtype==='F32')||!['F32','BF16','Q8','Q4'].includes(r.dtype))throw TypeError('GPU upload requires supported rank-two CPU tensor or F32 row vector');
   charge(r.n);
   const bytes=new Uint8Array(ensure().buffer,r.block.offset,r.block.bytes);
   // Copy only defined data and scales; clear alignment padding.
   const data=new Uint8Array(r.block.bytes),width={F32:4,BF16:2,Q8:1,Q4:0.5}[r.dtype];
   data.set(bytes.subarray(0,Math.ceil(r.n*width)));
   if(r.scaleOffset)data.set(bytes.subarray(r.scaleOffset,r.scaleOffset+4*r.shape[1]),r.scaleOffset);
   return {shape:r.shape.length===1?[1,r.shape[0]]:r.shape.slice(),dtype:r.dtype,scaleOffset:r.scaleOffset,data};
 }
 function reset(){setAttentionTrace(false);mixedKernels.clear();caches.clear();handles.clear();blocks=[];used=0;memory=null;}
 return {create,json,reshape,matmul,mapCompiled,reduceCompiled,binary,softmax,layerNorm,rmsNorm,rope,silu,swiGLU,attention,batchMatmul,splitHeads,mergeHeads,multiHeadAttention:(q,k,v,causal=false)=>attention(q,k,v,causal,true),groupedAttention:(q,k,v,causal=false)=>attention(q,k,v,causal,true,true),kvCreate,kvInfo,kvAppend,kvClear,kvFree,kvAttention,setAttentionTrace,takeAttentionTrace,embedding,lastArgmax,importNumeric,importCompact,importQuantized,quantize,cast,mixedMatmul,compiledMixedMatmul,tiedLogits,cachePosition,gpuSnapshot,dtype:h=>raw(h).dtype,tensorInfo:h=>{const r=raw(h);return {dtype:r.dtype,shape:r.shape.slice(),bytes:r.block.bytes};},isCache:h=>caches.has(h),transpose,release,reset,shape:h=>raw(h).shape.slice(),isHandle:h=>handles.has(h),stats:()=>({usedBytes:used,allocatedBytes:memory?.buffer.byteLength??0,maxBytes,handles:handles.size,blocks:blocks.length})};
}
