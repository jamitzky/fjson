import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interpreter} from '../js/fjson.mjs';
import {translateNice} from '../studio/fjnice.mjs';
import {compileWasm,instantiateWasm,runWasmExpression} from '../compiler/wasm/compiler.mjs';
import {createTensorArena} from '../compiler/wasm/tensor.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const cases=JSON.parse(read('./examples/compute.json'));
const index=JSON.parse(read('./contents.json'));
const chapters=new Map(index.parts.flatMap(p=>p.chapters).map(c=>[c.number,c]));
const ids=new Set();
function compare(a,b,t,id){
  if(t&&typeof b==='number'){assert.equal(typeof a,'number',id);assert.ok(Math.abs(a-b)<=t,id);return;}
  if(Array.isArray(b)){assert.ok(Array.isArray(a),id);assert.equal(a.length,b.length,id);b.forEach((v,i)=>compare(a[i],v,t,id));return;}
  assert.deepEqual(a,b,id);
}
for(const c of cases){
  assert.ok(!ids.has(c.id),c.id);ids.add(c.id);
  const chapter=chapters.get(c.chapter);
  assert.ok(chapter?.computeExamples?.includes(c.id),c.id);
  const md=read('./'+chapter.path);
  const section=md.split('### Compute-Beispiel '+c.id+'\n')[1]?.split('\n##')[0];
  assert.ok(section,c.id);
  const blocks=[...section.matchAll(/^```text\n([\s\S]*?)\n```$/gm)];
  assert.equal(blocks.length,1,c.id);assert.equal(blocks[0][1],c.nice,c.id);
  assert.ok(section.includes('Erwartetes Ergebnis: `'+JSON.stringify(c.expected)+'`'),c.id);
  const vm=new Interpreter({maxSteps:3000000,maxDepth:500});
  const ast=translateNice(c.nice);
  let result;
  if(c.kind==='hybrid'){
    const r=runWasmExpression(ast,vm,new Map(vm.global.values));
    assert.equal(r.backend,c.backend,c.id);
    assert.ok(section.includes('Erwartetes Backend: `'+c.backend+'`'),c.id);
    result=r.value;
    if(r.backend==='wasm')assert.ok(WebAssembly.validate(r.compiled.binary),c.id);
    compare(result,vm.eval(ast),c.tolerance,c.id);
    if(c.fusion)assert.equal(r.compiled.optimizations[0].arraysEliminated,2,c.id);
    if('simd' in c){
      assert.equal(!!r.compiled.simd,c.simd,c.id);
      if(c.simd)compare(instantiateWasm(compileWasm(ast,{simd:false})).run(),result,c.tolerance,c.id);
    }
  }else if(c.kind==='compiled'){
    assert.ok(section.includes('Aufrufargumente: `'+JSON.stringify(c.args)+'`'),c.id);
    assert.ok(section.includes('Compileroptionen: `'+JSON.stringify(c.options)+'`'),c.id);
    const compiled=compileWasm(ast,c.options);
    assert.ok(WebAssembly.validate(compiled.binary),c.id);
    result=instantiateWasm(compiled).run(...c.args);
    compare(result,vm.invoke(vm.eval(ast),c.args,0),c.tolerance,c.id);
  }else if(c.kind==='tensor'){
    const a=createTensorArena({maxBytes:131072});
    const bindings={tensor:[1,'create'],json:[1,'json'],free:[1,'release'],reshape:[2,'reshape'],transpose:[1,'transpose'],add:[2,(x,y)=>a.binary(x,y,'add')],softmax:[1,'softmax'],layernorm:[2,'layerNorm'],matmul:[2,'matmul'],batchmatmul:[2,'batchMatmul'],splitheads:[2,'splitHeads'],mergeheads:[1,'mergeHeads'],cast:[2,'cast'],tensorinfo:[1,'tensorInfo'],mixedmatmul:[2,'compiledMixedMatmul'],quantize:[2,'quantize'],rmsnorm:[2,'rmsNorm'],rope:[3,'rope'],swiglu:[2,'swiGLU'],causalattention:[3,(q,k,v)=>a.attention(q,k,v,true)],kvcreate:[2,'kvCreate'],kvappend:[3,'kvAppend'],kvattention:[2,'kvAttention']};
    for(const [name,[arity,f]] of Object.entries(bindings))vm.registerStudioNative('@'+name+'@wasm',arity,typeof f==='string'?a[f]:f);
    try{result=vm.eval(ast);}finally{a.reset();assert.equal(a.stats().usedBytes,0,c.id);assert.equal(a.stats().handles,0,c.id);}
  }else assert.fail('unknown compute example '+c.id);
  compare(result,c.expected,c.tolerance,c.id);
}
for(const chapter of chapters.values())for(const id of chapter.computeExamples??[])assert.ok(ids.has(id),id);
console.log(cases.length+' Handbook compute examples checked');
