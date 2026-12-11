import assert from 'node:assert/strict';
import {Interpreter} from '../../js/fjson.mjs';
import {translateNice} from '../../studio/fjnice.mjs';
import {compileWasm,instantiateWasm,runWasmExpression,WasmUnsupported} from './compiler.mjs';
const vm=new Interpreter(),original=new Map(vm.global.values);
const run=s=>runWasmExpression(translateNice(s),vm,original);
for(const s of ['2+3*4','let({x:=2,y:=x+3},x*y)','if(2<3,42,1/0)','if(2>3,1/0,42)','2<3','sqrt(144)','min(-2,3)','max(-2,3)','floor(-2.2)','ceil(-2.2)','abs(-2)','let({x:=2},let({x:=x+1},x*x))']){
 const ast=translateNice(s),r=run(s);assert.equal(r.backend,'wasm',s);assert.equal(r.value,vm.eval(ast),s);assert(WebAssembly.validate(r.compiled.binary));
}
const fn=instantiateWasm(compileWasm(translateNice('(x,y) -> x*x+y*y')));
assert.equal(fn.run(3,4),25);assert.throws(()=>fn.run(3));assert.throws(()=>fn.run('3',4));
for(let i=-30;i<=30;i++)for(let j=-10;j<=10;j++)assert.equal(fn.run(i,j),i*i+j*j);
assert.throws(()=>run('1/0'),/safe range/);
assert.throws(()=>run('sqrt(-1)'),/safe range/);
assert.throws(()=>run('(9007199254740991+1)-1'),/safe range/);
assert.equal(run('map(x -> x*x,range(5))').backend,'wasm');
assert.deepEqual(run('map(x -> x*x,range(5))').value,[0,1,4,9,16]);
assert.equal(run('map(x -> x*x,[1,2,3])').backend,'wasm');
assert.equal(run('let({plus:=min},2+3)').value,2);
assert.equal(run('let({plus:=min},2+3)').backend,'interpreter');
vm.eval({'@plus':'@min'});assert.equal(run('2+3').value,2);assert.equal(run('2+3').backend,'interpreter');
assert.throws(()=>compileWasm(['@pow',2,3]),WasmUnsupported);
assert.throws(()=>compileWasm(['@function',['@if'],1]),WasmUnsupported);
const limited=new Interpreter({maxSteps:2});assert.throws(()=>runWasmExpression(['@plus',1,2],limited,new Map(limited.global.values)),/step limit/);
console.log('WASM: scalar arithmetic, lexical locals, lazy branches, binary validation, 1281 function calls, errors, resource limits and fallback passed');

const fusionVm=new Interpreter({maxSteps:3000000}),fusionOriginal=new Map(fusionVm.global.values);
const fusionRun=s=>runWasmExpression(translateNice(s),fusionVm,fusionOriginal);
for(const s of [
 'reduce(plus,map(x -> x*x,range(100000)),0)',
 'reduce(plus,map(x -> x*x,range(0)),17)',
 'reduce(plus,map(x -> x*x,range(3,14,2)),0)',
 'reduce(min,map(x -> x*x,range(10,-4,-2)),1000)',
 'reduce(times,map(x -> x+1,range(6)),1)',
 'reduce(minus,map(x -> x/3,range(1,9)),10)',
 'reduce(divide,map(x -> x+1,range(1,6)),720)',
 'let({scale:=2},reduce(plus,map(x -> x*scale,range(10)),0))',
 'reduce(plus,map(x -> if(x<3,x*x,x+1),range(10)),0)'
]){
 const ast=translateNice(s),r=fusionRun(s);assert.equal(r.backend,'wasm',s);assert.equal(r.value,fusionVm.eval(ast),s);
 assert.ok(r.compiled.optimizations.length,s);assert.ok(r.compiled.wat.includes('loop'));
 assert.ok(r.compiled.maxSteps>=fusionVm.steps,s+' reference cost');
}
assert.equal(fusionRun('reduce(plus,map(x -> x*x,range(100000)),0)').value,333328333350000);
assert.equal(fusionRun('reduce(plus,map(x -> x*x,range(100000)),0)').compiled.optimizations[0].arraysEliminated,2);
assert.throws(()=>fusionRun('reduce(plus,map(x -> 1/x,range(2)),0)'),/safe range/);
assert.throws(()=>fusionRun('reduce(plus,map(x -> x+1,range(3)),9007199254740991)'),/safe range/);
assert.throws(()=>fusionRun('reduce(plus,map(x -> x,range(0,4,0)),0)'),/step must not be zero/);
assert.throws(()=>runWasmExpression(translateNice('reduce(plus,map(x -> x*x,range(100000)),0)'),new Interpreter(),original),/step limit/);
fusionVm.eval({'@plus':'@min'});
assert.equal(fusionRun('reduce(plus,map(x -> x*x,range(5)),100)').backend,'interpreter');
assert.equal(fusionRun('reduce(plus,map(x -> x*x,range(5)),100)').value,0);
console.log('WASM loop fusion: 100000 elements, signed strides, empty ranges, ordered folds, checked errors and dynamic operator fallback passed');

const arrayVm=new Interpreter({maxSteps:3000000}),arrayOriginal=new Map(arrayVm.global.values);
for(const s of ['map(x -> x*x,range(100000))','map(x -> x,range(0))','map(x -> x/3,range(10,-5,-3))','map(x -> if(x<3,x+1,x*x),range(8))','map(x -> let({y:=x+1},y*y),range(10))']){
 const ast=translateNice(s),r=runWasmExpression(ast,arrayVm,arrayOriginal);
 assert.equal(r.backend,'wasm',s);assert.deepEqual(r.value,arrayVm.eval(ast),s);
 assert.ok(r.compiled.maxSteps>=arrayVm.steps);assert.ok(r.compiled.wat.includes('f64.store'));
 assert.equal(r.compiled.arrayLength,r.value.length);assert.ok(WebAssembly.validate(r.compiled.binary));
}
const arrayFn=instantiateWasm(compileWasm(translateNice('a -> map(x -> x*a,range(4))')));
const first=arrayFn.run(2);assert.deepEqual(first,[0,2,4,6]);assert.deepEqual(arrayFn.run(3),[0,3,6,9]);assert.deepEqual(first,[0,2,4,6]);
assert.throws(()=>runWasmExpression(translateNice('map(x -> 1/x,range(3))'),arrayVm,arrayOriginal),/safe range/);
console.log('WASM linear memory arrays: 100000 elements, signed ranges, empty arrays, conditionals, parameters and independent copies passed');

const simdVm=new Interpreter({maxSteps:3000000}),simdOriginal=new Map(simdVm.global.values);
for(const source of [
 'map(x -> x*x,range(100000))','map(x -> x*x+1,range(7))',
 'map(x -> x/3,range(10,-5,-3))','map(x -> sqrt(abs(x)),range(-9,8))',
 'map(x -> min(x,-x),range(-3,4))','map(x -> max(x,-x),range(-3,4))',
 'map(x -> (x+2)*(x-3)/(x+20),range(-5,8))',
 'map(x -> x,range(9007199254740985,9007199254740991,2))'
]){
 const ast=translateNice(source),compiled=compileWasm(ast),scalar=compileWasm(ast,{simd:false});
 assert.ok(compiled.simd,source);assert.ok(!scalar.simd);assert.ok(WebAssembly.validate(compiled.binary),source);
 assert.deepEqual(instantiateWasm(compiled).run(),instantiateWasm(scalar).run(),source);
 assert.deepEqual(instantiateWasm(compiled).run(),simdVm.eval(ast),source);
 assert.equal(runWasmExpression(ast,simdVm,simdOriginal).backend,'wasm');
 assert.ok(compiled.wat.includes('v128.store'));
}
const simdFn=instantiateWasm(compileWasm(translateNice('a -> map(x -> x*a+1,range(5))')));
assert.deepEqual(simdFn.run(2),[1,3,5,7,9]);
for(const source of ['map(x -> if(x<3,x,x*x),range(8))','map(x -> let({y:=x+1},y*y),range(10))','map(x -> x*x,range(1))','map(x -> x*x,range(0))']){
 const ast=translateNice(source),c=compileWasm(ast);assert.ok(!c.simd);assert.deepEqual(instantiateWasm(c).run(),simdVm.eval(ast));
}
for(const source of ['map(x -> 1/x,range(3))','map(x -> (9007199254740991+x)-x,range(3))']){
 assert.throws(()=>runWasmExpression(translateNice(source),simdVm,simdOriginal),/safe range/);
}
const signed=compileWasm(['@map',['@function',['@x'],['@times','@x',-0]],['@range',-2,3]]);
assert.deepEqual(instantiateWasm(signed).run(),simdVm.eval(['@map',['@function',['@x'],['@times','@x',-0]],['@range',-2,3]]));
console.log('WASM SIMD: f64x2 operations, odd tails, signed strides, captured parameters, checked intermediates and scalar equivalence passed');

const inputAst=translateNice('xs -> map(x -> x*x+1,xs)');
for(const a of [[],[1,2,3],[-2,0.5,4],Array.from({length:10000},(_,i)=>i/10)]){
 const c=compileWasm(inputAst,{inputLength:a.length}),fn=instantiateWasm(c);
 assert.ok(WebAssembly.validate(c.binary));assert.deepEqual(fn.run(a),a.map(x=>x*x+1));
 assert.deepEqual(fn.run(Float64Array.from(a)),a.map(x=>x*x+1));
}
const inputFn=instantiateWasm(compileWasm(inputAst,{inputLength:2}));
assert.throws(()=>inputFn.run([1]),/fixed-length/);assert.throws(()=>inputFn.run([1,NaN]),/finite/);
assert.throws(()=>inputFn.run([1,1e100]),WebAssembly.RuntimeError);
assert.throws(()=>compileWasm(translateNice('xs -> xs'),{inputLength:2}),WasmUnsupported);
console.log('WASM fixed-length numeric input array tests passed');

import {compileMatrixMultiply} from './matrix.mjs';
for(const [m,k,n] of [[1,1,1],[2,3,4],[5,7,3],[16,16,16]]){
 const a=Array.from({length:m},(_,i)=>Array.from({length:k},(_,j)=>(i-j)/3));
 const b=Array.from({length:k},(_,i)=>Array.from({length:n},(_,j)=>(i+j)/7));
 const c=compileMatrixMultiply(m,k,n);assert.ok(WebAssembly.validate(c.binary));
 const fn=c.instantiate(),expected=a.map(row=>b[0].map((_,j)=>row.reduce((s,v,p)=>s+v*b[p][j],0)));
 assert.deepEqual(fn.run(a,b),expected);
}
const mat=compileMatrixMultiply(2,2,2).instantiate();
assert.deepEqual(mat.run([[1,2],[3,4]],[[5,6],[7,8]]),[[19,22],[43,50]]);
assert.throws(()=>mat.run([[1,2]],[[5,6],[7,8]]),/row count/);
assert.throws(()=>mat.run([[1,NaN],[3,4]],[[5,6],[7,8]]),/finite/);
assert.throws(()=>mat.run([[1e100,2],[3,4]],[[5,6],[7,8]]),WebAssembly.RuntimeError);
assert.throws(()=>compileMatrixMultiply(1024,1024,1024),/limit/);
console.log('WASM fixed-shape matrix multiplication tests passed');

const studioInputVm=new Interpreter(),studioInputOriginal=new Map(studioInputVm.global.values);
studioInputVm.eval({'@data':['@quote',[1,2,3]]});
for(const s of ['map(x -> x*x,[1,2,3])','map(x -> x*x,data)','map(x -> x+1,[])']){
 const ast=translateNice(s),r=runWasmExpression(ast,studioInputVm,studioInputOriginal);assert.equal(r.backend,'wasm');assert.deepEqual(r.value,studioInputVm.eval(ast));
}
for(const s of ['map(x -> x*x,[1,2+3])','map(x -> x,[1,"a"])']){
 const ast=translateNice(s),r=runWasmExpression(ast,studioInputVm,studioInputOriginal);assert.equal(r.backend,'interpreter');assert.deepEqual(r.value,studioInputVm.eval(ast));
}
import {matrixReference} from './matrix.mjs';
assert.deepEqual(matrixReference([[1,2],[3,4]],[[5,6],[7,8]]),[[19,22],[43,50]]);
assert.throws(()=>matrixReference([[1e100]],[[1]]),/safe range/);
console.log('Studio array specialization and matrix reference tests passed');

import {createTensorArena} from './tensor.mjs';
const arena=createTensorArena({maxBytes:65536,maxHandles:8});
const ta=arena.create([[1,2],[3,4]]),tb=arena.create([[5,6],[7,8]]);
const tc=arena.matmul(ta,tb);
assert.deepEqual(arena.json(tc),[[19,22],[43,50]]);
const td=arena.reshape(tc,[4]);assert.deepEqual(arena.json(td),[19,22,43,50]);
arena.release(tc);assert.deepEqual(arena.json(td),[19,22,43,50]);
assert.throws(()=>arena.json(tc),/invalid/);assert.throws(()=>arena.json({}),/invalid/);
const te=arena.transpose(ta);assert.deepEqual(arena.json(te),[[1,3],[2,4]]);
assert.throws(()=>arena.create([[1],[2,3]]),/ragged/);
assert.throws(()=>arena.reshape(td,[3]),/mismatch/);
arena.reset();assert.equal(arena.stats().usedBytes,0);assert.throws(()=>arena.json(ta),/invalid/);
const huge=arena.create([100000000]),huge2=arena.reshape(huge,[1,1]);
const before=arena.stats().usedBytes;assert.throws(()=>arena.matmul(huge2,huge2),WebAssembly.RuntimeError);assert.equal(arena.stats().usedBytes,before);
console.log('Persistent WASM tensor arena, shared matrix kernels, aliases, release, invalid handles and reset passed');

const tm=createTensorArena({maxBytes:65536});
const h=tm.create([[1,2],[3,4]]);
const q=tm.mapCompiled(h,['@function',['@x'],['@times','@x','@x']]);
assert.deepEqual(tm.json(q),[[1,4],[9,16]]);
assert.equal(tm.reduceCompiled(q,'@plus',0),30);
assert.equal(tm.reduceCompiled(q,'@minus',100),70);
assert.equal(tm.reduceCompiled(q,'@times',1),576);
const usedBefore=tm.stats().usedBytes;
assert.throws(()=>tm.mapCompiled(h,['@function',['@x'],['@divide','@x',0]]),WebAssembly.RuntimeError);
assert.equal(tm.stats().usedBytes,usedBefore);
assert.throws(()=>tm.mapCompiled(h,['@function',['@x'],['@plus','@x','@outside']]),WasmUnsupported);
assert.throws(()=>tm.mapCompiled(h,['@function',['@x'],['@plus','@x',1]],()=>{throw Error('guard');}),/guard/);
console.log('Shared-memory tensor map and ordered reduction tests passed');

const nn=createTensorArena({maxBytes:65536});
const xnn=nn.create([[1,2,3],[4,5,6]]),bias=nn.create([10,20,30]);
assert.deepEqual(nn.json(nn.binary(xnn,bias,'add')),[[11,22,33],[14,25,36]]);
assert.deepEqual(nn.json(nn.binary(bias,xnn,'sub')),[[9,18,27],[6,15,24]]);
const col=nn.create([[2],[3]]);
assert.deepEqual(nn.json(nn.binary(xnn,col,'mul')),[[2,4,6],[12,15,18]]);
const rank3=nn.create([[[1],[2]],[[3],[4]]]);
assert.deepEqual(nn.json(nn.binary(rank3,bias,'add')),[[[11,21,31],[12,22,32]],[[13,23,33],[14,24,34]]]);
assert.throws(()=>nn.binary(xnn,nn.create([1,2]),'add'),/incompatible/);
const zero=nn.create([0]),usedNN=nn.stats().usedBytes;
assert.throws(()=>nn.binary(xnn,zero,'div'),/safe numeric/);assert.equal(nn.stats().usedBytes,usedNN);
const logits=nn.create([[1000,1001,1002],[-1000,-1001,-1002]]);
const probs=nn.json(nn.softmax(logits));
for(const row of probs)assert.ok(Math.abs(row.reduce((a,b)=>a+b,0)-1)<1e-14);
assert.ok(Math.abs(probs[0][2]-0.6652409557748218)<1e-14);
assert.deepEqual(nn.json(nn.softmax(nn.create([[1000],[0]]))),[[1],[1]]);
const norm=nn.json(nn.layerNorm(xnn,1e-5));
for(const row of norm){assert.ok(Math.abs(row.reduce((a,b)=>a+b,0))<1e-12);assert.ok(Math.abs(row.reduce((s,v)=>s+v*v,0)/3-(2/3)/(2/3+1e-5))<1e-12);}
assert.deepEqual(nn.json(nn.layerNorm(nn.create([[7,7,7]]),1e-5)),[[0,0,0]]);
assert.throws(()=>nn.layerNorm(xnn,0),/epsilon/);
console.log('Tensor broadcasting, stable softmax and last-axis layer normalization passed');

const att=createTensorArena({maxBytes:65536});
const near=(actual,expected)=>{assert.equal(actual.length,expected.length);for(let i=0;i<actual.length;i++){assert.equal(actual[i].length,expected[i].length);for(let j=0;j<actual[i].length;j++)assert.ok(Math.abs(actual[i][j]-expected[i][j])<1e-12);}};
const aq=[[1,0],[0,1]],ak=[[1,0],[0,1]],av=[[10,20,30],[30,40,50]];
const aqh=att.create(aq),akh=att.create(ak),avh=att.create(av);
const refAttention=(q,k,v,causal=false)=>q.map((qr,i)=>{
 const keys=k.slice(0,causal?i+1:k.length);
 const scores=keys.map(kr=>qr.reduce((s,x,d)=>s+x*kr[d],0)/Math.sqrt(qr.length));
 const max=Math.max(...scores),w=scores.map(x=>Math.exp(x-max)),z=w.reduce((a,b)=>a+b,0);
 return v[0].map((_,d)=>w.reduce((s,x,j)=>s+x/z*v[j][d],0));
});
let start=att.stats();
const ao=att.attention(aqh,akh,avh);
near(att.json(ao),refAttention(aq,ak,av));assert.deepEqual(att.shape(ao),[2,3]);
assert.equal(att.stats().usedBytes,start.usedBytes+48);assert.equal(att.stats().handles,start.handles+1);
att.release(ao);assert.equal(att.stats().usedBytes,start.usedBytes);
const ac=att.attention(aqh,akh,avh,true);
near(att.json(ac),refAttention(aq,ak,av,true));assert.deepEqual(att.json(ac)[0],av[0]);
const single=att.create([[1000,0]]),bigKeys=att.create([[1,0],[2,0]]);
near(att.json(att.attention(single,bigKeys,avh)),refAttention([[1000,0]],[[1,0],[2,0]],av));
assert.throws(()=>att.attention(single,akh,avh,true),/equal query/);
assert.throws(()=>att.attention(aqh,avh,akh),/incompatible/);
const invalid=att.create([[100000000,0]]),invalidKeys=att.create([[100000000,0]]);
start=att.stats();
assert.throws(()=>att.attention(invalid,invalidKeys,att.reshape(invalid,[1,2])),/safe numeric/);
// Reshape created an alias, but the failed attention must not retain any storage.
assert.equal(att.stats().usedBytes,start.usedBytes);
const constrained=createTensorArena({maxBytes:65536,maxHandles:4});
const cq=constrained.create([[1]]),ck=constrained.create([[1]]),cv=constrained.create([[1]]);
start=constrained.stats();assert.throws(()=>constrained.attention(cq,ck,cv),/handle limit/);
assert.deepEqual(constrained.stats(),start);
let blocked=false;
const charged=createTensorArena({maxBytes:65536,charge:()=>{if(blocked)throw Error('budget');}});
const bq=charged.create([[1]]),bk=charged.create([[1]]),bv=charged.create([[1]]);
start=charged.stats();blocked=true;assert.throws(()=>charged.attention(bq,bk,bv),/budget/);assert.deepEqual(charged.stats(),start);
const growth=createTensorArena({maxBytes:131072});
const gq=growth.create([[1]]),gk=growth.create([[1]]),gv=growth.create([Array(5000).fill(2)]);
const go=growth.attention(gq,gk,gv);assert.deepEqual(growth.json(go),[Array(5000).fill(2)]);
console.log('Rank-two scaled dot-product and causal attention, stable logits, shape checks, budget, memory growth and cleanup passed');

const ba=createTensorArena({maxBytes:131072});
const aa=[[[1,2],[3,4]],[[5,6],[7,8]]],bb=[[[2,0],[0,2]],[[1,0],[0,3]]];
const ah=ba.create(aa),bh=ba.create(bb);
assert.deepEqual(ba.json(ba.batchMatmul(ah,bh)),aa.map((a,i)=>matrixReference(a,bb[i])));
const shared=ba.create(bb[0]);
assert.deepEqual(ba.json(ba.batchMatmul(ah,shared)),aa.map(a=>matrixReference(a,bb[0])));
assert.deepEqual(ba.json(ba.batchMatmul(shared,shared)),matrixReference(bb[0],bb[0]));
const left=ba.create([[[[1,2]]],[[[3,4]]]]),right=ba.create([[[[1],[2]],[[3],[4]],[[5],[6]]]]);
assert.deepEqual(ba.json(ba.batchMatmul(left,right)),[[[[5]],[[11]],[[17]]],[[[11]],[[25]],[[39]]]]);
assert.throws(()=>ba.batchMatmul(ah,ba.create([[[1,2]],[[1,2]],[[1,2]]])),/incompatible/);
const trapA=ba.create([[[1]],[[100000000]]]),trapB=ba.create([[[1]],[[100000000]]]);
let bmBefore=ba.stats();assert.throws(()=>ba.batchMatmul(trapA,trapB),WebAssembly.RuntimeError);
assert.equal(ba.stats().usedBytes,bmBefore.usedBytes);assert.equal(ba.stats().handles,bmBefore.handles);
const ma=createTensorArena({maxBytes:65536});
const embeddings=[[1,2,3,4],[5,6,7,8]];
const packed=ma.create(embeddings),split=ma.splitHeads(packed,2);
assert.deepEqual(ma.json(split),[[[1,2],[5,6]],[[3,4],[7,8]]]);
assert.deepEqual(ma.json(ma.mergeHeads(split)),embeddings);
const packed4=ma.create([embeddings,embeddings.map(r=>r.map(x=>x+10))]);
const split4=ma.splitHeads(packed4,2);
assert.deepEqual(ma.shape(split4),[2,2,2,2]);assert.deepEqual(ma.json(ma.mergeHeads(split4)),ma.json(packed4));
assert.throws(()=>ma.splitHeads(packed,3),/head count/);
const mQ=[[[1,0],[0,1]],[[2,0],[1,1]]],mK=[[[1,0],[0,1]],[[1,1],[0,1]]],mV=[[[10,20],[30,40]],[[100,200],[300,400]]];
const mq=ma.create(mQ),mk=ma.create(mK),mv=ma.create(mV);
for(const causal of [false,true]){
 const before=ma.stats(),out=ma.multiHeadAttention(mq,mk,mv,causal),actual=ma.json(out);
 for(let h=0;h<2;h++)near(actual[h],refAttention(mQ[h],mK[h],mV[h],causal));
 assert.equal(ma.stats().handles,before.handles+1);
 assert.equal(ma.stats().usedBytes,before.usedBytes+64);
 ma.release(out);
}
const mq4=ma.create([mQ,mK]),mk4=ma.create([mK,mQ]),mv4=ma.create([mV,mV]);
const mo4=ma.json(ma.multiHeadAttention(mq4,mk4,mv4,true));
for(let h=0;h<2;h++){near(mo4[0][h],refAttention(mQ[h],mK[h],mV[h],true));near(mo4[1][h],refAttention(mK[h],mQ[h],mV[h],true));}
assert.throws(()=>ma.multiHeadAttention(mq4,mk,mv4),/incompatible/);
assert.throws(()=>ma.attention(mq,mk,mv),/incompatible/);
console.log('Broadcasted compiled batched matrix multiply, split/merge heads and independent causal multi-head attention passed');

const modern=createTensorArena({maxBytes:131072});
const normInput=modern.create([[3,4],[0,0],[-2,2]]);
const normEps=1e-5;
near(modern.json(modern.rmsNorm(normInput,normEps)),[[3,4],[0,0],[-2,2]].map(r=>r.map(x=>x/Math.sqrt(r.reduce((s,v)=>s+v*v,0)/r.length+normEps))));
near(modern.json(modern.rmsNorm(modern.create([[1e-200,1e-200]]),1e-300)),[[1e-50,1e-50]]);
const extremeNorm=modern.json(modern.rmsNorm(modern.create([[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]]),1e-5));
near(extremeNorm,[[1,1]]);
assert.throws(()=>modern.rmsNorm(normInput,0),/epsilon/);
const rotInput=[[1,2,3,4],[2,3,4,5]];
const rotHandle=modern.create(rotInput);
function ropeRef(data,offset,theta){return data.map((r,t)=>{
 const half=r.length/2,lo=[],hi=[];
 for(let j=0;j<half;j++){const angle=(offset+t)*theta**(-j/half);lo.push(r[j]*Math.cos(angle)-r[j+half]*Math.sin(angle));hi.push(r[j]*Math.sin(angle)+r[j+half]*Math.cos(angle));}
 return [...lo,...hi];
});}
for(const offset of [0,5,123]){
 const rotated=modern.json(modern.rope(rotHandle,offset,10000));near(rotated,ropeRef(rotInput,offset,10000));
 for(let i=0;i<rotated.length;i++)assert.ok(Math.abs(rotated[i].reduce((s,x)=>s+x*x,0)-rotInput[i].reduce((s,x)=>s+x*x,0))<1e-12);
}
const rotBatch=modern.create([[rotInput,rotInput],[rotInput,rotInput]]);
const rb=modern.json(modern.rope(rotBatch,3,10000));
for(const batch of rb)for(const head of batch)near(head,ropeRef(rotInput,3,10000));
const oneToken=modern.create([rotInput[1]]);
near(modern.json(modern.rope(oneToken,6,10000)),[ropeRef(rotInput,5,10000)[1]]);
assert.throws(()=>modern.rope(rotHandle,-1,10000),/offset/);
assert.throws(()=>modern.rope(rotHandle,Number.MAX_SAFE_INTEGER,10000),/offset/);
assert.throws(()=>modern.rope(rotHandle,0,0),/theta/);
assert.throws(()=>modern.rope(modern.create([[1,2,3]]),0,10000),/even/);
const actInput=[[-1000,-2,0,2,1000]],act=modern.create(actInput),up=modern.create([[2,3,4,5,6]]);
const siluRef=x=>x/(1+Math.exp(-x));
near(modern.json(modern.silu(act)),actInput.map(r=>r.map(siluRef)));
near(modern.json(modern.swiGLU(act,up)),[actInput[0].map((x,i)=>siluRef(x)*[2,3,4,5,6][i])]);
assert.throws(()=>modern.swiGLU(act,rotHandle),/identical/);
const overflowG=modern.create([100000000]),overflowU=modern.create([100000000]);
let modernBefore=modern.stats();assert.throws(()=>modern.swiGLU(overflowG,overflowU),/safe numeric/);
assert.equal(modern.stats().usedBytes,modernBefore.usedBytes);assert.equal(modern.stats().handles,modernBefore.handles);
let modernBlocked=false;
const limitedModern=createTensorArena({maxBytes:65536,charge:()=>{if(modernBlocked)throw Error('budget');}});
const lm=limitedModern.create([[1,2]]);modernBefore=limitedModern.stats();modernBlocked=true;
for(const f of [()=>limitedModern.rmsNorm(lm,1e-5),()=>limitedModern.rope(lm,0,10000),()=>limitedModern.silu(lm),()=>limitedModern.swiGLU(lm,lm)]){assert.throws(f,/budget/);assert.deepEqual(limitedModern.stats(),modernBefore);}
console.log('Stable RMSNorm, split-half RoPE positions and norm preservation, SiLU, fused SwiGLU and resource checks passed');

const ga=createTensorArena({maxBytes:131072});
const gQ=Array.from({length:4},(_,h)=>Array.from({length:3},(_,t)=>[h+t+1,2-h+t]));
const gK=Array.from({length:2},(_,h)=>Array.from({length:3},(_,t)=>[h+t,1+t-h]));
const gV=Array.from({length:2},(_,h)=>Array.from({length:3},(_,t)=>[10*h+t,20*h+2*t,30*h-t]));
const gqh=ga.create(gQ),gkh=ga.create(gK),gvh=ga.create(gV);
for(const causal of [false,true]){
 const go=ga.groupedAttention(gqh,gkh,gvh,causal),actual=ga.json(go);
 for(let h=0;h<4;h++)near(actual[h],refAttention(gQ[h],gK[Math.floor(h/2)],gV[Math.floor(h/2)],causal));
 ga.release(go);
}
assert.throws(()=>ga.multiHeadAttention(gqh,gkh,gvh),/incompatible/);
assert.throws(()=>ga.groupedAttention(ga.create(gQ.slice(0,3)),gkh,gvh),/heads/);
const cacheBefore=ga.stats(),cache=ga.kvCreate([2,5,2],3);
assert.equal(ga.isCache(cache),true);assert.equal(ga.isHandle(cache),false);
assert.equal(ga.stats().usedBytes-cacheBefore.usedBytes,2*5*(2+3)*8);
assert.deepEqual(ga.kvInfo(cache),{length:0,capacity:5,keyShape:[2,5,2],valueShape:[2,5,3]});
assert.throws(()=>ga.kvAttention(gqh,cache),/nonempty/);
const fullGQA=ga.json(ga.groupedAttention(gqh,gkh,gvh,true));
const slices=(a,start,end)=>a.map(h=>h.slice(start,end));
function stepGQA(start,end){
 const q=ga.create(slices(gQ,start,end)),k=ga.create(slices(gK,start,end)),v=ga.create(slices(gV,start,end));
 const before=ga.stats();assert.equal(ga.kvAppend(cache,k,v),end);assert.deepEqual(ga.stats(),before);
 const output=ga.kvAttention(q,cache),actual=ga.json(output);
 for(let h=0;h<4;h++)near(actual[h],fullGQA[h].slice(start,end));
 for(const h of [q,k,v,output])ga.release(h);
}
stepGQA(0,2);stepGQA(2,3);
assert.throws(()=>ga.kvAppend(cache,gkh,gvh),/capacity/);assert.equal(ga.kvInfo(cache).length,3);
assert.throws(()=>ga.kvAppend(cache,gqh,gvh),/incompatible/);assert.equal(ga.kvInfo(cache).length,3);
ga.kvClear(cache);assert.equal(ga.kvInfo(cache).length,0);
stepGQA(0,1);stepGQA(1,2);stepGQA(2,3);
const beforeFreeCache=ga.stats();ga.kvFree(cache);assert.equal(ga.stats().usedBytes,beforeFreeCache.usedBytes-2*5*(2+3)*8);
assert.throws(()=>ga.kvInfo(cache),/released/);
const batchedCache=ga.kvCreate([2,2,4,2],3);
const batchQ=ga.create([gQ,gQ.map(h=>h.map(r=>r.map(x=>x+1)))]),batchK=ga.create([gK,gK]),batchV=ga.create([gV,gV.map(h=>h.map(r=>r.map(x=>x+100)))]);
ga.kvAppend(batchedCache,batchK,batchV);
const bgExpected=ga.json(ga.groupedAttention(batchQ,batchK,batchV,true)),bgActual=ga.json(ga.kvAttention(batchQ,batchedCache));
for(let b=0;b<2;b++)for(let h=0;h<4;h++)near(bgActual[b][h],bgExpected[b][h]);
ga.reset();assert.equal(ga.stats().usedBytes,0);assert.equal(ga.isCache(batchedCache),false);assert.throws(()=>ga.kvInfo(batchedCache),/released/);
let cacheBlocked=false;
const gLimited=createTensorArena({maxBytes:65536,charge:()=>{if(cacheBlocked)throw Error('budget');}});
const lc=gLimited.kvCreate([1,4,2],2),lk=gLimited.create([[[1,2]]]);
const beforeCharge=gLimited.stats();cacheBlocked=true;
assert.throws(()=>gLimited.kvAppend(lc,lk,lk),/budget/);assert.equal(gLimited.kvInfo(lc).length,0);assert.deepEqual(gLimited.stats(),beforeCharge);
const gHandles=createTensorArena({maxBytes:65536,maxHandles:1});
assert.throws(()=>gHandles.kvCreate([1,1,2],2),/handle limit/);assert.equal(gHandles.stats().usedBytes,0);assert.equal(gHandles.stats().handles,0);
console.log('GQA head sharing, cached prefill and token decode equivalence, batches, capacity, reset and resource limits passed');

import {readFileSync as tinyRead} from 'node:fs';
const tinyArena=createTensorArena({maxBytes:65536});
const tinyTable=tinyArena.create([[1,2],[3,4],[5,6]]);
assert.deepEqual(tinyArena.json(tinyArena.embedding(tinyTable,[2,0,2])),[[5,6],[1,2],[5,6]]);
assert.throws(()=>tinyArena.embedding(tinyTable,[3]),/token IDs/);
assert.throws(()=>tinyArena.embedding(tinyTable,[]),/token IDs/);
assert.equal(tinyArena.lastArgmax(tinyArena.create([[9,1,2],[-3,-1,-1]])),1);
tinyArena.reset();
const tinyVM=new Interpreter({maxSteps:1000000,maxDepth:500});
const tinyBindings={
 tensor:[1,'create'],json:[1,'json'],free:[1,'release'],stats:[0,'stats'],
 rmsnorm:[2,'rmsNorm'],mul:[2,(a,b)=>tinyArena.binary(a,b,'mul')],add:[2,(a,b)=>tinyArena.binary(a,b,'add')],
 batchmatmul:[2,'batchMatmul'],splitheads:[2,'splitHeads'],mergeheads:[1,'mergeHeads'],
 rope:[3,'rope'],swiglu:[2,'swiGLU'],causalgqa:[3,(q,k,v)=>tinyArena.groupedAttention(q,k,v,true)],
 kvcreate:[2,'kvCreate'],kvappend:[3,'kvAppend'],kvattention:[2,'kvAttention'],kvinfo:[1,'kvInfo'],kvfree:[1,'kvFree'],
 embedding:[2,'embedding'],lastargmax:[1,'lastArgmax']
};
for(const [name,[arity,fn]] of Object.entries(tinyBindings))tinyVM.registerStudioNative('@'+name+'@wasm',arity,typeof fn==='string'?tinyArena[fn]:fn);
const tinySource=tinyRead(new URL('./tinyllm.fjnice',import.meta.url),'utf8');
const tinyAst=translateNice(tinySource),tinyResult=tinyVM.eval(tinyAst);
near(tinyResult.full,tinyResult.incremental);near([tinyResult.extendedLast],[tinyResult.decodedLast]);
assert.equal(tinyResult.expectedNext,tinyResult.generated[0]);assert.deepEqual(tinyResult.cacheLengths,[4,4]);
assert.equal(tinyResult.stats.usedBytes,0);assert.equal(tinyResult.stats.handles,0);assert.equal(tinyArena.stats().blocks,0);
assert.deepEqual(tinyResult.full.map(r=>r.length),[8,8,8]);
assert(tinyResult.full[0].some((x,i)=>Math.abs(x-tinyResult.full[1][i])>1e-6));
assert(tinyResult.generated.every(i=>Number.isInteger(i)&&i>=0&&i<8));
// Independent plain-array decoder using reference matrix multiplication, attention and RoPE.
const tinyWeights={"emb":[[-0.1875,-0.25,-0.3125,0.0625],[0.1875,0.1875,-0.0625,-0.25],[0.5,0.3125,0.125,-0.3125],[0.0625,-0.4375,0.0625,0.4375],[0.5,-0.0625,-0.4375,-0.1875],[0.5,0.5,-0.125,0],[-0.1875,-0.125,-0.375,-0.1875],[-0.1875,0.375,0.1875,-0.4375]],"layers":[{"g1":[1,0.875,1.125,1],"wq":[[0.5,-0.125,0.125,0],[-0.3125,0.25,0.0625,0.375],[-0.125,-0.3125,-0.5,0.4375],[-0.125,-0.0625,0.5,0.0625]],"wk":[[0.4375,0.4375],[0.5,0.25],[0.1875,-0.0625],[0.1875,-0.4375]],"wv":[[0.375,-0.4375],[0.375,-0.375],[0.4375,0.4375],[-0.3125,-0.375]],"wo":[[-0.1875,-0.25,-0.125,0.5],[0.5,0.1875,0.3125,-0.4375],[-0.375,0.4375,-0.4375,0.25],[0.4375,-0.4375,-0.25,0.125]],"g2":[0.875,1,1,1.125],"wg":[[0.0625,-0.0625,0.5,0,0,0.375],[0.3125,0.3125,-0.0625,-0.0625,-0.1875,-0.3125],[0.1875,0.25,-0.125,-0.125,-0.375,0.25],[-0.5,0.1875,0.25,-0.25,-0.25,0.4375]],"wu":[[0.1875,0.3125,-0.125,-0.4375,0.1875,-0.0625],[-0.3125,0.125,-0.5,-0.4375,-0.3125,-0.125],[-0.5,-0.5,0.4375,-0.1875,-0.1875,0.125],[0.1875,0.25,0.375,0.0625,-0.4375,-0.5]],"wd":[[0.125,0.3125,0.4375,-0.4375],[-0.1875,-0.3125,0.25,0.125],[0.375,0.3125,-0.3125,-0.125],[0.125,-0.1875,-0.3125,0.3125],[0.25,-0.0625,-0.4375,0.25],[0.3125,-0.375,0.5,-0.4375]]},{"g1":[1,0.875,1.125,1],"wq":[[0.1875,0.125,0.3125,0.4375],[0.1875,-0.0625,0.0625,0.375],[0.1875,0.3125,0.25,-0.5],[0,-0.375,0.25,0.3125]],"wk":[[-0.125,-0.1875],[-0.1875,-0.4375],[-0.3125,-0.3125],[0.125,-0.1875]],"wv":[[-0.3125,0.5],[0.4375,0.25],[-0.3125,0.4375],[0.3125,-0.0625]],"wo":[[-0.375,0.4375,0.4375,-0.375],[-0.4375,0.125,-0.5,0.4375],[0.3125,-0.3125,-0.5,-0.3125],[0.4375,0.25,0.4375,-0.125]],"g2":[0.875,1,1,1.125],"wg":[[0.125,0.3125,-0.4375,-0.5,-0.25,0.4375],[-0.25,-0.1875,-0.4375,0.25,-0.5,0.375],[0.1875,-0.1875,0.4375,0.0625,-0.25,-0.5],[0.375,0.4375,-0.0625,0.4375,-0.1875,0.375]],"wu":[[0.0625,0.375,0.0625,0.1875,-0.3125,0.25],[-0.25,0.5,0.0625,-0.4375,-0.3125,0.25],[-0.5,0.1875,-0.25,0.125,-0.25,0.25],[0.5,-0.125,0.0625,-0.3125,0.25,0]],"wd":[[-0.5,-0.5,-0.5,0.25],[-0.0625,0.1875,-0.1875,-0.3125],[0,0.125,0.4375,-0.3125],[0.375,0.0625,0.4375,-0.5],[0.3125,-0.4375,-0.25,-0.1875],[-0.4375,-0.0625,-0.4375,-0.5]]}],"final":[1,1,0.875,1.125],"lm":[[0.125,-0.0625,-0.375,-0.375,0.5,0.0625,-0.1875,-0.5],[-0.3125,0.3125,-0.25,-0.25,-0.4375,0.25,-0.0625,0],[0.0625,0.375,0.4375,-0.1875,-0.3125,-0.5,0.1875,0.375],[0.1875,-0.4375,-0.4375,0.125,0.1875,-0.125,-0.1875,0.5]]};
const tnorm=(a,g)=>a.map(r=>{const d=Math.sqrt(r.reduce((s,x)=>s+x*x,0)/r.length+1e-5);return r.map((x,i)=>x/d*g[i]);});
const tadd=(a,b)=>a.map((r,i)=>r.map((v,j)=>v+b[i][j]));
const tsplit=(a,h)=>Array.from({length:h},(_,i)=>a.map(r=>r.slice(i*r.length/h,(i+1)*r.length/h)));
const tblock=(x,w)=>{
 const z=tnorm(x,w.g1),q=tsplit(matrixReference(z,w.wq),2).map(h=>ropeRef(h,0,10000));
 const k=ropeRef(matrixReference(z,w.wk),0,10000),v=matrixReference(z,w.wv);
 const heads=q.map(h=>refAttention(h,k,v,true)),merged=x.map((_,t)=>heads.flatMap(h=>h[t]));
 const r=tadd(x,matrixReference(merged,w.wo)),n=tnorm(r,w.g2);
 const g=matrixReference(n,w.wg),u=matrixReference(n,w.wu);
 return tadd(r,matrixReference(g.map((row,i)=>row.map((x,j)=>siluRef(x)*u[i][j])),w.wd));
};
const tref=ids=>matrixReference(tnorm(tinyWeights.layers.reduce(tblock,ids.map(i=>tinyWeights.emb[i])),tinyWeights.final),tinyWeights.lm);
near(tinyResult.full,tref([0,1,2]));near([tinyResult.decodedLast],[tref([0,1,2,tinyResult.generated[0]])[3]]);
console.log('TinyLLM: FJ@nice two-layer decoder, independent array reference, cached decode and zero live handles passed',tinyResult.generated);

import {openSafeTensors} from './tensor.mjs';
import {parseJson as parseWeightHeader} from '../../js/fjson.mjs';
function checkpoint(header,bytes){
 const h=new TextEncoder().encode(typeof header==='string'?header:JSON.stringify(header));
 const out=new ArrayBuffer(8+h.length+bytes.length),d=new DataView(out);
 d.setBigUint64(0,BigInt(h.length),true);
 new Uint8Array(out,8,h.length).set(h);new Uint8Array(out,8+h.length).set(bytes);return out;
}
const weightBytes=new Uint8Array(24),weightView=new DataView(weightBytes.buffer);
weightView.setUint16(0,0x3c00,true);weightView.setUint16(2,0xc000,true);weightView.setUint16(4,1,true);weightView.setUint16(6,0x8000,true);
weightView.setUint16(8,0x3fc0,true);weightView.setUint16(10,0xc020,true);
weightView.setFloat32(12,0.25,true);weightView.setFloat64(16,-0.75,true);
const weightHeader={__metadata__:{format:'test'},half:{dtype:'F16',shape:[2,2],data_offsets:[0,8]},bf:{dtype:'BF16',shape:[2],data_offsets:[8,12]},single:{dtype:'F32',shape:[1],data_offsets:[12,16]},double:{dtype:'F64',shape:[1],data_offsets:[16,24]}};
const archive=openSafeTensors(checkpoint(weightHeader,weightBytes),parseWeightHeader);
const wa=createTensorArena({maxBytes:65536});
assert.equal(archive.info().tensors.length,4);assert.equal(archive.info().metadata.format,'test');
assert.deepEqual(wa.json(archive.load(wa,'half')),[[1,-2],[2**-24,-0]]);
assert.deepEqual(wa.json(archive.load(wa,'half',true)),[[1,2**-24],[-2,-0]]);
assert.deepEqual(wa.json(archive.load(wa,'bf')),[1.5,-2.5]);
assert.deepEqual(wa.json(archive.load(wa,'single')),[0.25]);assert.deepEqual(wa.json(archive.load(wa,'double')),[-0.75]);
assert.throws(()=>archive.load(wa,'unknown'),/unknown/);
assert.throws(()=>archive.load(wa,'bf',true),/rank two/);
const ints=openSafeTensors(checkpoint({signed:{dtype:'I8',shape:[2],data_offsets:[0,2]},unsigned:{dtype:'U8',shape:[2],data_offsets:[2,4]}},[128,127,0,255]),parseWeightHeader);
assert.deepEqual(wa.json(ints.load(wa,'signed')),[-128,127]);assert.deepEqual(wa.json(ints.load(wa,'unsigned')),[0,255]);
const invalidFloat=openSafeTensors(checkpoint({w:{dtype:'F16',shape:[1],data_offsets:[0,2]}},[0,124]),parseWeightHeader),beforeWeightError=wa.stats();
assert.throws(()=>invalidFloat.load(wa,'w'),/safe numeric/);assert.deepEqual(wa.stats(),beforeWeightError);
for(const [header,bytes,err] of [
 [{w:{dtype:'F32',shape:[2],data_offsets:[0,4]}},[0,0,0,0],/byte size/],
 [{w:{dtype:'U8',shape:[1],data_offsets:[1,2]}},[0,0],/unindexed/],
 [{w:{dtype:'U8',shape:[1],data_offsets:[0,1]}},[0,0],/trailing/],
 [{w:{dtype:'U8',shape:[1],data_offsets:[0,1]},v:{dtype:'U8',shape:[1],data_offsets:[0,1]}},[0],/overlapping/],
 [{w:{dtype:'F8',shape:[1],data_offsets:[0,1]}},[0],/unsupported/],
 ['{"w":{"dtype":"U8","shape":[1],"data_offsets":[0,1]},"w":{"dtype":"U8","shape":[1],"data_offsets":[0,1]}}',[0],/duplicate/]
])assert.throws(()=>openSafeTensors(checkpoint(header,bytes),parseWeightHeader),err);
assert.throws(()=>openSafeTensors(new ArrayBuffer(9),parseWeightHeader),/size/);
assert.throws(()=>openSafeTensors(checkpoint(weightHeader,weightBytes),parseWeightHeader,{maxHeaderBytes:8}),/header length/);
const emptyWeight=openSafeTensors(checkpoint({empty:{dtype:'F32',shape:[0,2],data_offsets:[0,0]}},[]),parseWeightHeader);
assert.throws(()=>emptyWeight.load(wa,'empty'),/nonempty/);
let rejectImport=false;const limitedImport=createTensorArena({maxBytes:65536,charge:()=>{if(rejectImport)throw Error('budget');}});
const oldWeightStats=limitedImport.stats();rejectImport=true;
assert.throws(()=>archive.load(limitedImport,'half'),/budget/);assert.deepEqual(limitedImport.stats(),oldWeightStats);
console.log('Restricted safetensors FP64/FP32/FP16/BF16/I8/U8 import, transpose, strict header and resource checks passed');

const mixed=createTensorArena({maxBytes:65536});
const mx=mixed.create([[1,2,3],[-1,0,1]]),mw=mixed.create([[1,-2,0],[2,1,0],[3,4,0]]);
const mx32=mixed.cast(mx,'F32'),mw32=mixed.cast(mw,'F32');
assert.deepEqual(mixed.tensorInfo(mx32),{dtype:'F32',shape:[2,3],bytes:24});
assert.deepEqual(mixed.json(mixed.mixedMatmul(mx32,mw32)),[[14,12,0],[2,6,0]]);
assert.throws(()=>mixed.matmul(mx32,mw32),/F64/);
assert.throws(()=>mixed.reshape(mx32,[6]),/F64/);
assert.deepEqual(mixed.json(mixed.cast(mx32,'F64')),mixed.json(mx));
for(const bits of [4,8]){
 const quant=mixed.quantize(mw32,bits),deq=mixed.json(quant),result=mixed.mixedMatmul(mx32,quant);
 assert.equal(mixed.tensorInfo(quant).dtype,'Q'+bits);
 const qmax=2**(bits-1)-1;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(deq[i][j]-mixed.json(mw)[i][j])<4/qmax/2+1e-6);
 const ref=mixed.json(mx).map(r=>deq[0].map((_,j)=>r.reduce((s,x,i)=>Math.fround(s+Math.fround(x*Math.fround(deq[i][j]))),0)));
 assert.deepEqual(mixed.json(result),ref);mixed.release(quant);mixed.release(result);
}
const halfNative=archive.loadCompact(mixed,'half'),halfT=archive.loadCompact(mixed,'half',true),bfNative=archive.loadCompact(mixed,'bf');
assert.equal(mixed.dtype(halfNative),'F16');assert.equal(mixed.dtype(bfNative),'BF16');
assert.deepEqual(mixed.json(halfNative),[[1,-2],[2**-24,-0]]);
assert.deepEqual(mixed.json(halfT),[[1,2**-24],[-2,-0]]);
assert.deepEqual(mixed.json(bfNative),[1.5,-2.5]);
assert.deepEqual(mixed.json(mixed.mixedMatmul(mixed.cast(mixed.create([[1,2]]),'F32'),halfNative)),[[Math.fround(1+2**-23),-2]]);
assert.equal(mixed.dtype(archive.loadCompact(mixed,'single')),'F32');
assert.throws(()=>archive.loadCompact(mixed,'double'),/compact import/);
const oldMixed=mixed.stats();assert.throws(()=>invalidFloat.loadCompact(mixed,'w'),/safe numeric/);assert.deepEqual(mixed.stats(),oldMixed);
const largeW=mixed.cast(mixed.create([Array.from({length:35},(_,i)=>i-17),Array.from({length:35},(_,i)=>i/4)]),'F32');
const largeX=mixed.cast(mixed.create([[2,3]]),'F32');
assert.deepEqual(mixed.json(mixed.mixedMatmul(largeX,largeW)),[Array.from({length:35},(_,i)=>2*(i-17)+3*i/4)]);
const odd=mixed.quantize(mixed.create([[-1,0,1]]),4);
assert.ok(Math.abs(mixed.json(odd)[0][0]+1)<1e-6);assert.ok(Math.abs(mixed.json(odd)[0][2]-1)<1e-6);
mixed.release(odd);
const boundedMixed=createTensorArena({maxBytes:65536,maxHandles:2});
const only=boundedMixed.create([[1]]),only32=boundedMixed.cast(only,'F32'),boundBefore=boundedMixed.stats();
assert.throws(()=>boundedMixed.quantize(only32,4),/handle limit/);assert.deepEqual(boundedMixed.stats(),boundBefore);
mixed.reset();assert.equal(mixed.stats().usedBytes,0);
console.log('Compact F32/F16/BF16 weights, Q4/Q8 column quantization, tiled F32 matmul and legacy dtype guards passed');

import {compileMixedMatrix} from './matrix.mjs';
const compiledMix=createTensorArena({maxBytes:131072});
const mxC=compiledMix.cast(compiledMix.create([[0.5,-1.25,2],[3,0.25,-0.5]]),'F32');
for(const width of [1,3,4,5,7,8,35]){
 const rows=Array.from({length:3},(_,p)=>Array.from({length:width},(_,j)=>((p*width+j)%13-6)/4));
 const base=compiledMix.cast(compiledMix.create(rows),'F32');
 const bf=compiledMix.importCompact([3,width],'BF16',i=>{
   const tmp=new DataView(new ArrayBuffer(4));tmp.setFloat32(0,rows[Math.floor(i/width)][i%width],true);return tmp.getUint32(0,true)>>>16;
 });
 for(const w of [base,bf,compiledMix.quantize(base,4),compiledMix.quantize(base,8)]){
   const dtype=compiledMix.dtype(w);
   for(const flag of [false,true]){
     const code=compileMixedMatrix(2,3,width,dtype,{simd:flag});
     assert.equal(code.simd,flag&&width>=4);assert(WebAssembly.validate(code.binary));
     const ref=compiledMix.mixedMatmul(mxC,w),actual=compiledMix.compiledMixedMatmul(mxC,w,flag);
     assert.deepEqual(compiledMix.json(actual),compiledMix.json(ref));
     compiledMix.release(ref);compiledMix.release(actual);
   }
   const single=compiledMix.cast(compiledMix.create([[0.5,-1.25,2]]),'F32');
   const ref=compiledMix.mixedMatmul(single,w),actual=compiledMix.compiledMixedMatmul(single,w);
   assert.deepEqual(compiledMix.json(actual),compiledMix.json(ref));
   compiledMix.release(single);compiledMix.release(ref);compiledMix.release(actual);compiledMix.release(w);
 }
}
const halfC=archive.loadCompact(compiledMix,'half');
const halfX=compiledMix.cast(compiledMix.create([[1,2]]),'F32');
assert.deepEqual(compiledMix.json(compiledMix.compiledMixedMatmul(halfX,halfC)),compiledMix.json(compiledMix.mixedMatmul(halfX,halfC)));
const hugeX=compiledMix.cast(compiledMix.create([[100000000]]),'F32'),hugeW=compiledMix.cast(compiledMix.create([[100000000,100000000,100000000,100000000,100000000]]),'F32');
const beforeTrap=compiledMix.stats();
for(const flag of [false,true]){assert.throws(()=>compiledMix.compiledMixedMatmul(hugeX,hugeW,flag),WebAssembly.RuntimeError);assert.deepEqual(compiledMix.stats(),beforeTrap);}
compiledMix.reset();assert.equal(compiledMix.stats().usedBytes,0);
const rx=compiledMix.cast(compiledMix.create([[1,2]]),'F32'),rw=compiledMix.cast(compiledMix.create([[1,2,3,4],[5,6,7,8]]),'F32');
assert.deepEqual(compiledMix.json(compiledMix.compiledMixedMatmul(rx,rw)),[[11,14,17,20]]);
console.log('Compiled mixed precision scalar/SIMD, signed Q4/Q8, BF16, tails, M=1, traps and session reset passed');

const fp=createTensorArena({maxBytes:65536});
const fpMake=a=>{const t=fp.create(a),r=fp.cast(t,'F32');fp.release(t);return r;};
const fpA=fpMake([[1,2],[3,4]]),fpB=fpMake([2,3]),fpC=fp.binary(fpA,fpB,'mul');
assert.deepEqual(fp.json(fpC),[[2,6],[6,12]]);assert.equal(fp.dtype(fpC),'F32');
assert.throws(()=>fp.binary(fpA,fp.create([1,2]),'add'),/dtype mismatch/);
const fpSplit=fp.splitHeads(fpA,2);assert.deepEqual(fp.json(fp.mergeHeads(fpSplit)),[[1,2],[3,4]]);
for(const fn of [h=>fp.rmsNorm(h,1e-5),h=>fp.layerNorm(h,1e-5),h=>fp.softmax(h),h=>fp.rope(h,1,10000),h=>fp.silu(h),h=>fp.swiGLU(h,h)]){
 const out=fn(fpA);assert.equal(fp.dtype(out),'F32');assert(fp.json(out).flat().every(Number.isFinite));fp.release(out);
}
const fpCache=fp.kvCreate([1,4,2],2,'F32'),fpK=fpMake([[[1,0],[0,1]]]),fpV=fpMake([[[10,20],[30,40]]]);
const beforeFP=fp.stats();fp.kvAppend(fpCache,fpK,fpV);assert.deepEqual(fp.stats(),beforeFP);
const fpQ=fpMake([[[1,0],[0,1]],[[2,0],[0,2]]]);
const fullFP=fp.groupedAttention(fpQ,fpK,fpV,true),cacheFP=fp.kvAttention(fpQ,fpCache);
assert.equal(fp.dtype(fullFP),'F32');assert.deepEqual(fp.json(fullFP),fp.json(cacheFP));
const badFP=fp.create([[[1,0]]]);assert.throws(()=>fp.kvAppend(fpCache,badFP,badFP),/dtype mismatch/);assert.equal(fp.kvInfo(fpCache).length,2);
assert.throws(()=>fp.kvAttention(badFP,fpCache),/dtype mismatch/);fp.kvFree(fpCache);
fp.reset();assert.equal(fp.stats().usedBytes,0);
const mixedSource=tinyRead(new URL('./tinyllm-mixed.fjnice',import.meta.url),'utf8');
const maxDelta=(a,b)=>Math.max(...a.flatMap((r,i)=>r.map((v,j)=>Math.abs(v-b[i][j]))));
const tinyMixedReport=[];
for(const bits of [0,8,4]){
 const vm=new Interpreter({maxSteps:1000000,maxDepth:500}),ar=createTensorArena({maxBytes:65536});
 const native={
 tensor:[1,ar.create],json:[1,ar.json],free:[1,ar.release],stats:[0,ar.stats],
 cast:[2,ar.cast],quantize:[2,ar.quantize],tensorinfo:[1,ar.tensorInfo],
 rmsnorm:[2,ar.rmsNorm],mul:[2,(a,b)=>ar.binary(a,b,'mul')],add:[2,(a,b)=>ar.binary(a,b,'add')],
 mixedmatmul:[2,ar.compiledMixedMatmul],splitheads:[2,ar.splitHeads],mergeheads:[1,ar.mergeHeads],
 rope:[3,ar.rope],swiglu:[2,ar.swiGLU],causalgqa:[3,(q,k,v)=>ar.groupedAttention(q,k,v,true)],
 kvcreate32:[2,(s,d)=>ar.kvCreate(s,d,'F32')],kvappend:[3,ar.kvAppend],kvattention:[2,ar.kvAttention],kvinfo:[1,ar.kvInfo],kvfree:[1,ar.kvFree],
 embedding:[2,ar.embedding],lastargmax:[1,ar.lastArgmax]
 };
 for(const [name,[arity,fn]] of Object.entries(native))vm.registerStudioNative('@'+name+'@wasm',arity,fn);
 const ast=translateNice(mixedSource.replace('bits := 4,','bits := '+bits+','));
 const t0=performance.now(),res=vm.eval(ast),ms=performance.now()-t0;
 assert(maxDelta(res.full,res.incremental)<1e-6);
 assert(maxDelta([res.extendedLast],[res.decodedLast])<1e-6);
 assert.equal(res.generated[0],res.expectedNext);assert.deepEqual(res.cacheLengths,[4,4]);
 assert.equal(res.stats.usedBytes,0);assert.equal(res.stats.handles,0);
 const error=maxDelta(res.full,tinyResult.full);
 assert(error<(bits===0?1e-5:bits===8?0.1:0.8));
 if(bits===0)assert.deepEqual(res.generated,tinyResult.generated);
 tinyMixedReport.push({mode:bits===0?'FP32':'Q'+bits,maxLogitError:error,generated:res.generated,exampleWeightBytes:res.weightBytes,coldExampleMs:ms});
}
console.log('Mixed TinyLLM full/cache equivalence and FP64 reference comparison',JSON.stringify(tinyMixedReport));

import {openSafeTensorBlob,stageSafeTensorWeights} from './tensor.mjs';
const streamBuffer=checkpoint(weightHeader,weightBytes),rangesRead=[];
const sourceBlob={size:streamBuffer.byteLength,slice(lo,hi){rangesRead.push([lo,hi]);return {arrayBuffer:async()=>streamBuffer.slice(lo,hi)};}};
const stream=await openSafeTensorBlob(sourceBlob,parseWeightHeader);
const payloadStart=8+Number(new DataView(streamBuffer).getBigUint64(0,true));
assert.deepEqual(rangesRead,[[0,8],[8,payloadStart]]);
assert.deepEqual(stream.info(),archive.info());
const sa=createTensorArena({maxBytes:65536});
const staged=await stageSafeTensorWeights(stream,[{name:'half',mode:'Q4',transpose:true},{name:'bf',mode:'F32',transpose:false}],sa);
assert.deepEqual(rangesRead.slice(2),[[payloadStart,payloadStart+8],[payloadStart+8,payloadStart+12]]);
const originalHalf=archive.load(sa,'half',true),qReference=sa.quantize(originalHalf,4);
assert.deepEqual(sa.json(staged.get('half')),sa.json(qReference));
assert.deepEqual(sa.json(staged.get('bf')),[1.5,-2.5]);
assert.equal(sa.dtype(staged.get('half')),'Q4');
for(const h of [...staged.values(),originalHalf,qReference])sa.release(h);
assert.equal(sa.stats().usedBytes,0);
let countReads=rangesRead.length;
await assert.rejects(stageSafeTensorWeights(stream,[{name:'half',mode:'Q4',transpose:true},{name:'half',mode:'F32',transpose:false}],sa),/duplicate/);
assert.equal(rangesRead.length,countReads);
let current=true;
await assert.rejects(stageSafeTensorWeights(stream,[{name:'half',mode:'Q8',transpose:false},{name:'bf',mode:'F32',transpose:false}],sa,{isCurrent:()=>current,onProgress:()=>{current=false;}}),/cancelled/);
assert.equal(sa.stats().usedBytes,0);
await assert.rejects(stageSafeTensorWeights(stream,[{name:'half',mode:'F32',transpose:false},{name:'bf',mode:'Q4',transpose:false}],sa),/shape/);
assert.equal(sa.stats().usedBytes,0);
const shortSource=await openSafeTensorBlob(sourceBlob,parseWeightHeader,{maxTensorBytes:3});
countReads=rangesRead.length;await assert.rejects(shortSource.prepare('half'),/slice limit/);assert.equal(rangesRead.length,countReads);
const nativePrepared=await stream.prepare('half','native',true),nativeH=nativePrepared.importInto(sa);
assert.equal(sa.dtype(nativeH),'F16');assert.deepEqual(sa.json(nativeH),[[1,2**-24],[-2,-0]]);
sa.release(nativeH);
const badStream=await openSafeTensorBlob(new Blob([checkpoint({w:{dtype:'F16',shape:[1,1],data_offsets:[0,2]}},[0,124])]),parseWeightHeader);
await assert.rejects(stageSafeTensorWeights(badStream,[{name:'w',mode:'Q4',transpose:false}],sa),/safe numeric/);
assert.equal(sa.stats().usedBytes,0);
console.log('Header-only safetensors open, selective range reads, direct quantization, staged import and cancellation passed');

import {createByteBPE,smol135Plan} from './tensor.mjs';
const alphabet=[...Array.from({length:94},(_,i)=>33+i),...Array.from({length:12},(_,i)=>161+i),...Array.from({length:68},(_,i)=>174+i)];
const letters=alphabet.slice();let additional=0;
for(let i=0;i<256;i++)if(!alphabet.includes(i)){alphabet.push(i);letters.push(256+additional++);}
const toyVocab=Object.fromEntries(letters.map((c,i)=>[String.fromCodePoint(c),i]));
const newTokens=['he','hel','hell','hello','Ġhello','<eos>'];
for(const [i,t] of newTokens.entries())toyVocab[t]=256+i;
const toyDoc={normalizer:null,post_processor:null,padding:null,truncation:null,decoder:{type:'ByteLevel'},pre_tokenizer:{type:'Sequence',pretokenizers:[{type:'Digits',individual_digits:true},{type:'ByteLevel',add_prefix_space:false,use_regex:true}]},added_tokens:[{content:'<eos>',id:261,special:true,normalized:false,single_word:false,lstrip:false,rstrip:false}],model:{type:'BPE',vocab:toyVocab,merges:['h e','he l','hel l','hell o','Ġ hello']}};
const tokenizer=createByteBPE(toyDoc);
assert.deepEqual(tokenizer.encode('hello hello'),[259,260]);
assert.deepEqual(tokenizer.encode('hello<eos>hello'),[259,261,259]);
assert.equal(tokenizer.decode([259,261,259],true),'hellohello');
assert.equal(tokenizer.decode([259,261,259],false),'hello<eos>hello');
for(const t of ['Grüße 世界 🌍','  a  b \n','12345','\ufeffTest','hello 123<eos> hello'])assert.equal(tokenizer.decode(tokenizer.encode(t)),t);
assert.equal(tokenizer.encode('123').length,3);
assert.throws(()=>tokenizer.decode([99999]),/unknown/);
assert.throws(()=>tokenizer.encode('a'.repeat(8193)),/length/);
assert.throws(()=>createByteBPE({...toyDoc,normalizer:{type:'Lowercase'}}),/unsupported/);
assert.throws(()=>createByteBPE({...toyDoc,model:{...toyDoc.model,merges:['h e','h e']}}),/duplicate/);
const cfg={model_type:'llama',hidden_size:576,intermediate_size:1536,num_hidden_layers:30,num_attention_heads:9,num_key_value_heads:3,vocab_size:49152,rope_theta:100000,rms_norm_eps:1e-5,tie_word_embeddings:true,hidden_act:'silu',max_position_embeddings:8192,attention_bias:false};
const checkpointInfo={tensors:[{name:'model.embed_tokens.weight',shape:[49152,576],dtype:'BF16'},{name:'model.norm.weight',shape:[576],dtype:'BF16'}]};
for(let i=0;i<30;i++){
 const p='model.layers.'+i+'.';
 for(const [suffix,shape] of [['input_layernorm.weight',[576]],['post_attention_layernorm.weight',[576]],['self_attn.q_proj.weight',[576,576]],['self_attn.k_proj.weight',[192,576]],['self_attn.v_proj.weight',[192,576]],['self_attn.o_proj.weight',[576,576]],['mlp.gate_proj.weight',[1536,576]],['mlp.up_proj.weight',[1536,576]],['mlp.down_proj.weight',[576,1536]]])checkpointInfo.tensors.push({name:p+suffix,shape,dtype:'BF16'});
}
const smolManifest=smol135Plan(cfg,checkpointInfo,4);
assert.equal(smolManifest.length,272);assert.equal(smolManifest.filter(t=>t.mode==='Q4').length,210);
assert.equal(smolManifest.filter(t=>t.transpose).length,210);
assert(!smolManifest.some(t=>t.name==='lm_head.weight'));
assert.equal(smol135Plan(cfg,checkpointInfo,8).filter(t=>t.mode==='Q8').length,210);
assert.throws(()=>smol135Plan({...cfg,hidden_size:512},checkpointInfo,4),/configuration/);
assert.throws(()=>smol135Plan(cfg,{tensors:checkpointInfo.tensors.slice(1)},4),/missing/);
console.log('ByteLevel BPE merges, UTF-8, special tokens, digits, limits and SmolLM2-135M weight manifest passed');

const tiedArena=createTensorArena({maxBytes:65536});
const tf32=a=>{const h=tiedArena.create(a),r=tiedArena.cast(h,'F32');tiedArena.release(h);return r;};
const tiedX=tf32([[99,99],[1,2]]),tiedW=tf32([[1,2],[3,4],[-1,2],[0,1],[2,0]]);
assert.deepEqual(tiedArena.json(tiedArena.tiedLogits(tiedX,tiedW)),[[5,11,3,2,2]]);
assert(WebAssembly.validate(compileMixedMatrix(1,576,49152,'F32',{transposed:true}).binary));
assert.throws(()=>compileMixedMatrix(2,2,2,'F32',{transposed:true}),/limit/);
const tc1=tiedArena.kvCreate([1,1,2],2,'F32'),tc2=tiedArena.kvCreate([1,1,2],2,'F32');
assert.equal(tiedArena.cachePosition([tc1,tc2]),0);
assert.throws(()=>tiedArena.cachePosition([tc1,tc1]),/duplicate/);
const tk=tf32([[[1,2]]]);tiedArena.kvAppend(tc1,tk,tk);
assert.throws(()=>tiedArena.cachePosition([tc1,tc2]),/positions differ/);
tiedArena.kvAppend(tc2,tk,tk);assert.throws(()=>tiedArena.cachePosition([tc1,tc2]),/capacity/);
const decoderSource=tinyRead(new URL('./llama-decoder.fjnice',import.meta.url),'utf8');
const dArena=createTensorArena({maxBytes:65536}),dVM=new Interpreter({maxSteps:1000000,maxDepth:500});
const d32=a=>{const h=dArena.create(a),r=dArena.cast(h,'F32');dArena.release(h);return r;};
const dWeights=[d32(tinyWeights.emb),...tinyWeights.layers.flatMap(w=>['g1','g2','wq','wk','wv','wo','wg','wu','wd'].map(k=>d32(w[k]))),d32(tinyWeights.final)];
const dBindings={
 embedding:[2,dArena.embedding],rmsnorm:[2,dArena.rmsNorm],mul:[2,(a,b)=>dArena.binary(a,b,'mul')],add:[2,(a,b)=>dArena.binary(a,b,'add')],
 mixedmatmul:[2,dArena.compiledMixedMatmul],splitheads:[2,dArena.splitHeads],mergeheads:[1,dArena.mergeHeads],rope:[3,dArena.rope],swiglu:[2,dArena.swiGLU],
 kvcreate32:[2,(s,d)=>dArena.kvCreate(s,d,'F32')],kvappend:[3,dArena.kvAppend],kvattention:[2,dArena.kvAttention],kvposition:[1,dArena.cachePosition],kvclear:[1,dArena.kvClear],kvfree:[1,dArena.kvFree],
 tiedlogits:[2,dArena.tiedLogits],lastargmax:[1,dArena.lastArgmax],free:[1,dArena.release],json:[1,dArena.json]
};
for(const [name,[arity,fn]] of Object.entries(dBindings))dVM.registerStudioNative('@'+name+'@wasm',arity,fn);
dVM.registerStudioNative('@fixture@wasm',0,()=>dWeights);
let layerRecords=[];
dVM.registerStudioNative('@probe@wasm',6,(i,a,b,g,e,eps)=>{layerRecords.push(makeLayerObservation(dArena,i,a,b,g,e,eps,dArena.takeAttentionTrace(),true));return null;});
dVM.eval(translateNice(decoderSource));
dVM.eval(translateNice('decoder := makeDecoder(fixture@wasm(),{"num_hidden_layers":2,"num_attention_heads":2,"num_key_value_heads":1,"hidden_size":4,"rms_norm_eps":0.00001,"rope_theta":10000},4)'));
const tiedTable=tinyWeights.emb[0].map((_,j)=>tinyWeights.emb.map(row=>row[j]));
const tiedReference=ids=>matrixReference(tnorm(tinyWeights.layers.reduce(tblock,ids.map(i=>tinyWeights.emb[i])),tinyWeights.final),tiedTable);
for(let t=0;t<3;t++){
 const actual=dVM.eval(translateNice('let({h:=apply(decoder["step"],['+t+']),v:=json@wasm(h),f:=free@wasm(h)},v)'));
 const expect=[tiedReference(Array.from({length:t+1},(_,i)=>i))[t]];
 assert(maxDelta(actual,expect)<1e-5);
}
dVM.eval(translateNice('apply(decoder["clear"],[null])'));
const nextExpected=tiedReference([0])[0];
assert.equal(dVM.eval(translateNice('apply(decoder["next"],[0])')),nextExpected.indexOf(Math.max(...nextExpected)));
dVM.eval(translateNice('apply(decoder["clear"],[null])'));
// Reuse the same decoder weights; first free only its caches via close after the probe test.
// Test the probe hook in a separate decoder with separately owned weight handles.
const observedWeights=[d32(tinyWeights.emb),...tinyWeights.layers.flatMap(w=>['g1','g2','wq','wk','wv','wo','wg','wu','wd'].map(k=>d32(w[k]))),d32(tinyWeights.final)];
dVM.registerStudioNative('@observedfixture@wasm',0,()=>observedWeights);
dVM.eval(translateNice('observed := makeDecoder(observedfixture@wasm(),{"num_hidden_layers":2,"num_attention_heads":2,"num_key_value_heads":1,"hidden_size":4,"rms_norm_eps":0.00001,"rope_theta":10000},4)'));
dArena.setAttentionTrace(true);
for(let t=0;t<3;t++){
 layerRecords=[];
 const actual=dVM.eval(translateNice('let({h:=apply(observed["stepProbe"],['+t+',probe@wasm]),v:=json@wasm(h),f:=free@wasm(h)},v)'));
 assert(maxDelta(actual,[tiedReference(Array.from({length:t+1},(_,i)=>i))[t]])<1e-5);
 assert.equal(layerRecords.length,2);
 for(const l of layerRecords){
   assert(l.outputRms>=0&&l.updateRms>=0);assert.equal(l.attention.length,2);
   for(const h of l.attention){assert.equal(h.keyCount,t+1);assert(Math.abs(h.probabilities.reduce((a,b)=>a+b,0)-1)<1e-12);assert(h.entropyBits>=0&&h.entropyBits<=Math.log2(t+1)+1e-12);}
 }
 assert.equal(layerRecords.at(-1).lens.topId,actual[0].indexOf(Math.max(...actual[0])));
}
dArena.setAttentionTrace(false);
dVM.eval(translateNice('apply(observed["close"],[null])'));
dVM.eval(translateNice('apply(decoder["close"],[null])'));
assert.equal(dArena.stats().handles,0);assert.equal(dArena.stats().usedBytes,0);
console.log('Generic FJ@nice Llama decoder, tied output kernel, cache positions and cleanup passed');

assert.equal(createTensorArena({maxBytes:512*1024*1024,largeHostArena:true}).stats().maxBytes,512*1024*1024);
assert.throws(()=>createTensorArena({maxBytes:512*1024*1024}),/invalid tensor limits/);
assert.deepEqual(createByteBPE({...toyDoc,post_processor:{type:'ByteLevel',trim_offsets:false}}).encode('hello'),[259]);
assert.throws(()=>createByteBPE({...toyDoc,post_processor:{type:'TemplateProcessing'}}),/unsupported/);

import {generateTokenSequence} from './tensor.mjs';
let sequenceCalls=[];
const generatedSequence=await generateTokenSequence([10,11],5,0,{next:id=>{sequenceCalls.push(id);return ({10:99,11:12,12:13,13:0})[id];}});
assert.deepEqual(sequenceCalls,[10,11,12,13]);
assert.deepEqual(generatedSequence,{generated:[12,13,0],consumed:4,reason:'eos'});
assert.deepEqual(await generateTokenSequence([1],1,0,{next:()=>2}),{generated:[2],consumed:1,reason:'limit'});
let sequenceCurrent=true;sequenceCalls=[];
assert.deepEqual(await generateTokenSequence([1,2],3,0,{next:id=>{sequenceCalls.push(id);return 3;},isCurrent:()=>sequenceCurrent,yieldControl:async()=>{sequenceCurrent=false;}}),{generated:[],consumed:1,reason:'cancelled'});
assert.deepEqual(sequenceCalls,[1]);
await assert.rejects(generateTokenSequence([],2,0,{next:()=>1}),/generation requires/);
await assert.rejects(generateTokenSequence([1],33,0,{next:()=>1}),/generation requires/);
await assert.rejects(generateTokenSequence([1],2,0,{next:()=>NaN}),/invalid predicted/);
console.log('Bounded generation, prefill, EOS, cancellation and token validation passed');

const sparseVocab={...toyDoc.model.vocab};delete sparseVocab.z;
const sparseTokenizer=createByteBPE({...toyDoc,model:{...toyDoc.model,vocab:sparseVocab}});
assert.deepEqual(sparseTokenizer.encode('hezllo'),[259]);
assert.deepEqual(sparseTokenizer.encode('z'),[]);

const compactEmbArena=createTensorArena({maxBytes:65536});
const compactRows=[[1,-2,0.5],[3,4,-1],[-1,2,0],[0,1,2],[2,0,3]];
const compactEmb=compactEmbArena.importCompact([5,3],'BF16',i=>{
 const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,compactRows[Math.floor(i/3)][i%3],true);return v.getUint32(0,true)>>>16;
});
const emb32=compactEmbArena.cast(compactEmb,'F32');
const lookup=compactEmbArena.embedding(compactEmb,[4,0,2]);
assert.equal(compactEmbArena.dtype(lookup),'F32');
assert.deepEqual(compactEmbArena.json(lookup),[compactRows[4],compactRows[0],compactRows[2]]);
const input=compactEmbArena.embedding(emb32,[1,0]);
const expected=compactEmbArena.tiedLogits(input,emb32),actual=compactEmbArena.tiedLogits(input,compactEmb);
assert.deepEqual(compactEmbArena.json(actual),compactEmbArena.json(expected));
assert(WebAssembly.validate(compileMixedMatrix(1,576,49152,'BF16',{transposed:true}).binary));
assert(WebAssembly.validate(compileMixedMatrix(1,3,5,'BF16',{transposed:true,simd:false}).binary));
assert.equal(smol135Plan(cfg,checkpointInfo,4)[0].mode,'native');
for(const h of [lookup,input,expected,actual,emb32,compactEmb])compactEmbArena.release(h);
assert.equal(compactEmbArena.stats().usedBytes,0);
console.log('Native BF16 tied embeddings, F32 lookup and identical logits passed');

const vecQuantArena=createTensorArena({maxBytes:65536});
for(const width of [4,5,6,7,8,12,17,32]){
 const rows=Array.from({length:17},(_,r)=>Array.from({length:width},(_,c)=>((r*13+c*7)%29-14)*(c+1)/8));
 const a=vecQuantArena.importCompact([2,17],'F32',i=>(i%7-3)/4);
 const b=vecQuantArena.importCompact([17,width],'F32',i=>rows[Math.floor(i/width)][i%width]);
 for(const bits of [4,8]){
   const w=vecQuantArena.quantize(b,bits),ref=vecQuantArena.mixedMatmul(a,w),v=vecQuantArena.compiledMixedMatmul(a,w),scalar=vecQuantArena.compiledMixedMatmul(a,w,false);
   assert.deepEqual(vecQuantArena.json(v),vecQuantArena.json(ref));
   assert.deepEqual(vecQuantArena.json(v),vecQuantArena.json(scalar));
   for(const h of [w,ref,v,scalar])vecQuantArena.release(h);
 }
 for(const h of [a,b])vecQuantArena.release(h);
}
assert.equal(vecQuantArena.stats().usedBytes,0);
console.log('Packed SIMD Q4/Q8 dequantization, odd-width fallback and exact scalar agreement passed');

import {compileGpuMatrix,createGpuTensorArena} from './tensor.mjs';
for(const dtype of ['F32','BF16','Q8','Q4']){
 const offset=dtype==='Q8'?24:dtype==='Q4'?12:0;
 const source=compileGpuMatrix(2,3,8,dtype,offset);
 assert.match(source,/@compute @workgroup_size\(64\)/);assert.match(source,/y\[col\] = sum/);
 if(dtype==='Q4')assert.match(source,/p\/8u/);
 if(dtype==='Q8')assert.match(source,/p\/4u/);
}
assert.throws(()=>compileGpuMatrix(2,3,8,'Q4',4),/layout/);
assert.throws(()=>compileGpuMatrix(2000,2000,2000,'F32'),/limit/);
// Mock checks resource ownership and dispatch protocol, not GPU arithmetic.
{
let gpuDispatches=0,gpuDestroyed=0,gpuWrites=0,gpuDeviceClosed=false;
const fakeGpu={
 limits:{maxBufferSize:65536,maxStorageBufferBindingSize:65536,maxComputeWorkgroupsPerDimension:65535},
 createBuffer({size}){return {size,destroy(){gpuDestroyed++;}};},
 queue:{writeBuffer(){gpuWrites++;},submit(){},onSubmittedWorkDone(){return Promise.resolve();}},
 createShaderModule({code}){return {code};},
 createComputePipeline(){return {getBindGroupLayout(){return {};}};},
 createBindGroup(){return {};},
 createCommandEncoder(){return {copyBufferToBuffer(){},beginComputePass(){return {setPipeline(){},setBindGroup(){},dispatchWorkgroups(n){gpuDispatches+=n;},end(){}};},finish(){return {};}};},
 destroy(){gpuDeviceClosed=true;}
};
const gpuTest=createGpuTensorArena(fakeGpu,{usage:{STORAGE:1,COPY_SRC:2,COPY_DST:4,MAP_READ:8},mapMode:{READ:1},maxBytes:4096});
const gpuCpu=createTensorArena({maxBytes:65536});
const ga=gpuCpu.importCompact([1,3],'F32',i=>i+1),gb=gpuCpu.importCompact([3,5],'F32',i=>i-7),gq=gpuCpu.quantize(gb,4);
const gx=gpuTest.upload(gpuCpu.gpuSnapshot(ga)),gw=gpuTest.upload(gpuCpu.gpuSnapshot(gq));
const gy=gpuTest.matmul(gx,gw);assert.deepEqual(gpuTest.info(gy),{dtype:'F32',shape:[1,5],bytes:24});
assert.equal(gpuWrites,2);assert.equal(gpuDispatches,1);
assert.throws(()=>gpuTest.matmul(gw,gx),/F32/);
gpuTest.release(gy);assert.equal(gpuTest.isHandle(gy),false);await Promise.resolve();
assert.equal(gpuDestroyed,1);
const gpuNorm=gpuTest.rmsNorm(gx,1e-5),gpuGate=gpuTest.swiGLU(gx,gx),gpuSum=gpuTest.add(gx,gx),gpuMul=gpuTest.mul(gx,gx);
assert.deepEqual(gpuTest.info(gpuNorm).shape,[1,3]);
assert.equal(gpuDispatches,5);assert.throws(()=>gpuTest.rope(gx,1,0,10000),/RoPE/);
assert.throws(()=>gpuTest.swiGLU(gx,gw),/shapes/);
const gc=gpuTest.kvCreate(1,2,3);
assert.equal(gpuTest.kvAppend(gc,gx,gx),1);
const go=gpuTest.kvAttention(gx,gc,1);assert.deepEqual(gpuTest.info(go).shape,[1,3]);
assert.equal(gpuTest.kvAppend(gc,gx,gx),2);assert.throws(()=>gpuTest.kvAppend(gc,gx,gx),/capacity/);
gpuTest.kvClear(gc);assert.equal(gpuTest.kvInfo(gc).length,0);
assert.throws(()=>gpuTest.kvAttention(gx,gc,1),/query token/);
gpuTest.kvFree(gc);assert.equal(gpuTest.isCache(gc),false);await gpuTest.flush();
gpuTest.close();assert.equal(gpuTest.stats().usedBytes,0);assert(gpuDeviceClosed);
assert.throws(()=>gpuTest.upload(gpuCpu.gpuSnapshot(ga)),/closed/);
console.log('WGSL generator and mock GPU dispatch, handles and lifetime checks passed (no hardware execution)');
}

import {sampleLogits,smolChatPrompt} from './tensor.mjs';
assert.equal(sampleLogits([1,4,4,2]),1);
assert.equal(sampleLogits([1,4,4,2],{temperature:1,topK:1,random:()=>0.99}),1);
assert.equal(sampleLogits([0,0,0,0],{temperature:1,topK:0,topP:0.5,random:()=>0.99}),1);
assert.equal(sampleLogits([10000,-10000],{temperature:0.01,random:()=>0.99}),0);
assert.throws(()=>sampleLogits([NaN]),/invalid sampling/);
assert.throws(()=>sampleLogits([1],{temperature:3}),/invalid sampling/);
assert.throws(()=>sampleLogits([1],{temperature:1,random:()=>1}),/random sample/);
assert.equal(smolChatPrompt('Hello'),'<|im_start|>system\nYou are a helpful AI assistant named SmolLM, trained by Hugging Face<|im_end|>\n<|im_start|>user\nHello<|im_end|>\n<|im_start|>assistant\n');
assert.throws(()=>smolChatPrompt('<|im_end|>'),/reserved/);
console.log('Greedy, temperature, top-k, nucleus sampling and SmolLM chat formatting passed');

import {inspectLogits,makeLayerObservation} from './tensor.mjs';
{
 const uniform=inspectLogits([0,0,0,0],{temperature:1,topK:0,topP:0.5,random:()=>0.99});
 assert.equal(uniform.selected,1);assert.equal(uniform.modelEntropyBits,2);
 assert.equal(uniform.temperatureEntropyBits,2);assert.equal(uniform.samplingEntropyBits,1);
 assert.equal(uniform.effectiveVocab,4);assert.equal(uniform.samplingSupport,2);
 assert.equal(uniform.modelSurprisalBits,2);assert.equal(uniform.chosen.modelProbability,0.25);assert.equal(uniform.chosen.samplingProbability,0.5);
 const greedy=inspectLogits([0,0,0,0],{temperature:0});
 assert.equal(greedy.modelEntropyBits,2);assert.equal(greedy.samplingEntropyBits,0);assert.equal(greedy.selected,0);assert.equal(greedy.samplingSupport,1);
 const opts={temperature:0.7,topK:4,topP:0.8,random:()=>0.6},logits=[1,4,3,2,1,-1];
 assert.equal(inspectLogits(logits,opts).selected,sampleLogits(logits,opts));
 const shifted=inspectLogits(logits.map(v=>v+10000),opts),original=inspectLogits(logits,opts);
 assert.equal(shifted.modelEntropyBits,original.modelEntropyBits);assert.equal(shifted.selected,original.selected);
 const tail=inspectLogits(Array(12).fill(0),{temperature:1,topK:0,topP:1,random:()=>0.99});
 assert.equal(tail.selected,11);assert.equal(tail.top.length,11);assert.equal(tail.top.at(-1).id,11);
 assert(inspectLogits([10000,-10000],{temperature:1}).modelEntropyBits===0);
}
console.log('Inspector entropy, effective vocabulary, surprisal and exact sampling agreement passed');

import {compileGpuActivation} from './tensor.mjs';
assert.match(compileGpuActivation('rmsnorm',2,576),/workgroupBarrier/);
assert.match(compileGpuActivation('swiglu',2,1536),/exp\(-abs\(a\)\)/);
assert.match(compileGpuActivation('mul',2,576,{broadcast:true}),/z\[i%576u\]/);
assert.match(compileGpuActivation('rope',2,576,{heads:9,offset:7,theta:100000}),/i%64u/);
assert.match(compileGpuActivation('rope',2,576,{heads:9,offset:7,theta:100000}),/array<f32,64>/);
assert.doesNotMatch(compileGpuActivation('rope',2,576,{heads:9,offset:7,theta:100000}),/pow\(|cos\(|sin\(/);
assert.throws(()=>compileGpuActivation('rmsnorm',1,5,{epsilon:0}),/epsilon/);
assert.throws(()=>compileGpuActivation('rope',1,5,{heads:2}),/RoPE/);
console.log('GPU activation shader generation and dispatch protocol passed (mock device)');

import {compileGpuAttention} from './tensor.mjs';
assert.match(compileGpuAttention(9,3,64,128),/head\/3u/);
assert.match(compileGpuAttention(9,3,64,128),/scores: array<f32,512>/);
assert.throws(()=>compileGpuAttention(9,2,64,128),/dimensions/);
assert.throws(()=>compileGpuAttention(9,3,64,513),/dimensions/);
console.log('GPU persistent KV cache protocol and GQA shader generation passed (mock device)');

import {compileGpuEmbedding,compileGpuTiedLogits} from './tensor.mjs';
assert.match(compileGpuEmbedding(49152,576,7,'BF16'),/7u\*576u/);
assert.match(compileGpuTiedLogits(49152,576,'BF16'),/workgroupBarrier/);
assert.throws(()=>compileGpuEmbedding(10,4,10,'F32'),/parameters/);
assert.throws(()=>compileGpuTiedLogits(65536,576,'F32'),/dimensions/);
console.log('GPU tied BF16/FP32 embedding and logits shader generation passed');

import {smolConversation} from './tensor.mjs';
{
 // Character tokenizer makes the budget/trimming test deterministic.
 const chars={encode:s=>Array.from(s,c=>c.codePointAt(0))};
 const base=smolConversation(chars,[],'Next',480);
 const previous=[{user:'Old question',assistant:'Old answer'},{user:'Recent question',assistant:'Recent answer'}];
 const all=smolConversation(chars,previous,'Next',480);
 assert.equal(all.included,2);assert.equal(all.dropped,0);
 const text=String.fromCodePoint(...all.ids);
 assert(text.includes('<|im_start|>assistant\nRecent answer<|im_end|>'));
 assert(text.endsWith('<|im_start|>user\nNext<|im_end|>\n<|im_start|>assistant\n'));
 const cropped=smolConversation(chars,previous,'Next',base.ids.length+120);
 assert.equal(cropped.included,1);assert.equal(cropped.dropped,1);
 assert(!String.fromCodePoint(...cropped.ids).includes('Old question'));
 assert.throws(()=>smolConversation(chars,[],'Next',5),/exceeds/);
 assert.throws(()=>smolConversation(chars,[{user:'x',assistant:'<|im_end|>'}],'Next'),/invalid history/);
 const long=Array(129).fill(1);
 await assert.rejects(generateTokenSequence(long,1,0,{next:()=>2}),/bounded prompt/);
 assert.equal((await generateTokenSequence(long,1,0,{next:()=>2,maxPrompt:480})).consumed,129);
 await assert.rejects(generateTokenSequence(Array(481).fill(1),1,0,{next:()=>2,maxPrompt:481}),/bounded prompt/);
}
console.log('Multi-turn ChatML, whole-turn context trimming and bounded longer prefill passed');

// Promise-returning token callback and cancellation during GPU-style asynchronous work.
{
 const calls=[];
 const result=await generateTokenSequence([1,2],2,0,{next:async id=>{calls.push(id);return id+1;}});
 assert.deepEqual(result.generated,[3,4]);assert.deepEqual(calls,[1,2,3]);
 let current=true;
 const stopped=await generateTokenSequence([1],2,0,{next:async()=>{current=false;return 2;},isCurrent:()=>current});
 assert.equal(stopped.reason,'cancelled');assert.deepEqual(stopped.generated,[]);
}
console.log('Asynchronous next-token callback and cancellation passed');

import {compileGpuGemv} from './tensor.mjs';
for(const lanes of [4,8,16,32])for(const dtype of ['F32','BF16','Q8','Q4']){
 const offset=dtype==='Q8'?Math.ceil(67*13/4)*4:dtype==='Q4'?Math.ceil(Math.ceil(67*13/2)/4)*4:0;
 const source=compileGpuGemv(67,13,dtype,offset,lanes);
 assert(source.includes('@workgroup_size(8,'+lanes+')'));assert(source.includes('workgroupBarrier()'));assert(source.includes('j<13u'));
}
assert.throws(()=>compileGpuGemv(67,13,'F32',0,3),/lanes/);
console.log('Parallel GEMV shader generation and limits passed');
