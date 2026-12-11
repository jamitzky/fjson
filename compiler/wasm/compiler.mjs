// SPDX-License-Identifier: GPL-3.0-only
// FJSON numeric subset -> WebAssembly binary. No external tools or host imports.
// Checked scalar f64 arithmetic with explicit lexical bindings.
const wasmOps = new Map([
 ['@plus',[2,0xa0,'f64.add']],['@minus',[2,0xa1,'f64.sub']],
 ['@times',[2,0xa2,'f64.mul']],['@divide',[2,0xa3,'f64.div']],
 ['@min',[2,0xa4,'f64.min']],['@max',[2,0xa5,'f64.max']],
 ['@negate',[1,0x9a,'f64.neg']],['@abs',[1,0x99,'f64.abs']],
 ['@sqrt',[1,0x9f,'f64.sqrt']],['@floor',[1,0x9c,'f64.floor']],
 ['@ceil',[1,0x9b,'f64.ceil']],['@trunc',[1,0x9d,'f64.trunc']]
]);
const wasmCompare = new Map([['@lt',[0x63,'f64.lt']],['@le',[0x65,'f64.le']],['@gt',[0x64,'f64.gt']],['@gte',[0x66,'f64.ge']]]);
const wasmReserved = new Set(['@quote','@function','@let','@letrec','@if','@and','@or','@try','@apply']);
export class WasmUnsupported extends Error {constructor(message){super(message);this.name='WasmUnsupported';}}
function wasmReject(message){throw new WasmUnsupported(message);}
function wasmU(n){const a=[];do{const x=n%128;n=Math.floor(n/128);a.push(x|(n?128:0));}while(n);return a;}
function wasmF(n){const a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,n,true);return [0x44,...a];}
function wasmSection(id,a){return [id,...wasmU(a.length),...a];}
function wasmName(n){return typeof n==='string'&&n.length>1&&n.startsWith('@')&&!wasmReserved.has(n);}
function wasmNumeric(n){return typeof n==='number'&&Number.isFinite(n);}
// Every arithmetic result is checked, not only the final result.
// The helper traps on NaN, infinity, or an integer outside the safe range.
const wasmCheck=[0x20,0,0x20,0,0x62, // x != x
 0x20,0,0x99,...wasmF(Number.MAX_VALUE),0x64,0x72, // abs(x)>MAX_VALUE
 0x20,0,0x20,0,0x9d,0x61,0x20,0,0x99,...wasmF(Number.MAX_SAFE_INTEGER),0x64,0x71,0x72,
 0x04,0x40,0x00,0x0b,0x20,0,0x0b];

const wasmVectorOps=new Map([
 ['@plus',[2,0xf0,'f64x2.add']],['@minus',[2,0xf1,'f64x2.sub']],
 ['@times',[2,0xf2,'f64x2.mul']],['@divide',[2,0xf3,'f64x2.div']],
 ['@min',[2,0xf4,'f64x2.min']],['@max',[2,0xf5,'f64x2.max']],
 ['@abs',[1,0xec,'f64x2.abs']],['@negate',[1,0xed,'f64x2.neg']],
 ['@sqrt',[1,0xef,'f64x2.sqrt']]
]);
const wasmSimd=(op,...args)=>[0xfd,...wasmU(op),...args];
function wasmVectorExpression(expr,scope,index,stride,temp){
 const get=i=>[0x20,...wasmU(i)],set=i=>[0x21,...wasmU(i)];
 if(wasmNumeric(expr))return {bytes:[...wasmF(expr),...wasmSimd(20)],wat:['f64.const '+(Object.is(expr,-0)?'-0':String(expr)),'f64x2.splat']};
 if(typeof expr==='string'&&scope.has(expr)){
   const i=scope.get(expr);
   // Generate the second range element by one scalar addition, exactly
   // like the reference iterator; captures are splatted unchanged.
   return {bytes:[...get(i),...wasmSimd(20),...(i===index?[...get(i),...wasmF(stride),0xa0,...wasmSimd(34,1)]:[])],
     wat:['local.get '+i,'f64x2.splat',...(i===index?['local.get '+i,'f64.const '+stride,'f64.add','f64x2.replace_lane 1']:[])]};
 }
 if(!Array.isArray(expr)||!expr.length||scope.has(expr[0]))return null;
 const op=wasmVectorOps.get(expr[0]);if(!op||expr.length!==op[0]+1)return null;
 const args=expr.slice(1).map(a=>wasmVectorExpression(a,scope,index,stride,temp));if(args.some(a=>!a))return null;
 // Each nested expression leaves its vector on the operand stack.
 // A single scratch local is safe because it is used only after operands
 // have been evaluated. Validate both lanes before yielding the vector.
 return {bytes:[...args.flatMap(a=>a.bytes),...wasmSimd(op[1]),...set(temp),
   ...get(temp),...wasmSimd(33,0),0x10,0,0x1a,
   ...get(temp),...wasmSimd(33,1),0x10,0,0x1a,...get(temp)],
   wat:[...args.flatMap(a=>a.wat),op[2],'local.set '+temp,
     'local.get '+temp,'f64x2.extract_lane 0','call $check','drop',
     'local.get '+temp,'f64x2.extract_lane 1','call $check','drop','local.get '+temp]};
}

export function compileWasm(ast,{maxNodes=4096,maxDepth=128,simd=true,inputLength=null,sharedInput=false}={}){
 let params=[],body=ast;
 if(Array.isArray(ast)&&ast[0]==='@function'){
   if(ast.length!==3||!Array.isArray(ast[1])||!ast[1].every(wasmName)||new Set(ast[1]).size!==ast[1].length||ast[1].length>64)wasmReject('numeric functions require distinct positional parameters (max 64)');
   params=ast[1];body=ast[2];
 }
 if(sharedInput&&inputLength===null)wasmReject('shared input requires length');
 let slots=params.length+(sharedInput?1:0),nodes=0,steps=0,depthUsed=0;
 const optimizations=[];
 let arrayLength=null,vectorLocal=false,inputBytes=0;
 if(inputLength!==null&&(!Number.isSafeInteger(inputLength)||inputLength<0||inputLength>1000000||params.length!==1))wasmReject('fixed numeric input requires one parameter and length 0..1000000');
 const dependencies=new Set(),env=new Map(params.map((n,i)=>[n,i]));
 const inputName=inputLength===null?null:params[0];
 const inputMap=inputLength!==null&&Array.isArray(body)&&body[0]==='@map'&&body[2]===inputName;
 if(inputLength!==null&&!inputMap)wasmReject('fixed array input supports map over its parameter only');
 if(inputMap){env.delete(inputName);inputBytes=inputLength*8;}
 const emit=(expr,scope,depth=0)=>{
   if(++nodes>maxNodes||depth>maxDepth)wasmReject('compiler size/depth limit');
   depthUsed=Math.max(depthUsed,depth);steps++;
   if(wasmNumeric(expr))return {bytes:wasmF(expr),wat:['f64.const '+String(expr)],type:'f64'};
   if(typeof expr==='boolean')return {bytes:[0x41,expr?1:0],wat:['i32.const '+Number(expr)],type:'bool'};
   if(typeof expr==='string'&&scope.has(expr)){const i=scope.get(expr);return {bytes:[0x20,...wasmU(i)],wat:['local.get '+i],type:'f64'};}
   if(!Array.isArray(expr)||!expr.length)wasmReject('unsupported value or free reference');
   const [head,...args]=expr;
   if(head==='@reduce'){
     // Core library order is reduce(fn, items, initial), not reduce(fn, initial, items).
     const [reducer,mapped,initial]=args;
     if(args.length!==3||!['@plus','@times','@min','@max','@minus','@divide'].includes(reducer)||
       !wasmNumeric(initial)||!Array.isArray(mapped)||mapped.length!==3||mapped[0]!=='@map')wasmReject('unsupported reduce pattern');
     const [,lambda,range]=mapped;
     if(!Array.isArray(lambda)||lambda.length!==3||lambda[0]!=='@function'||!Array.isArray(lambda[1])||
       lambda[1].length!==1||!wasmName(lambda[1][0])||!Array.isArray(range)||range[0]!=='@range'||
       range.length<2||range.length>4||!range.slice(1).every(Number.isSafeInteger))wasmReject('fusion requires unary lambda and literal integer range');
     for(const name of ['@reduce','@map','@range',reducer]){
       if(scope.has(name))wasmReject('locally shadowed fusion operation: '+name);
       dependencies.add(name);
     }
     const rs=range.slice(1),[start,stop,stride]=rs.length===1?[0,rs[0],1]:rs.length===2?[rs[0],rs[1],1]:rs;
     if(!stride)wasmReject('zero range stride');
     // Compute exact iteration count using BigInt, including extreme endpoints.
     const dist=stride>0?BigInt(stop)-BigInt(start):BigInt(start)-BigInt(stop),step=BigInt(Math.abs(stride));
     const count=dist<=0n?0n:(dist+step-1n)/step;
     if(count>1000000n)wasmReject('fusion iteration limit');
     // A last increment outside the safe range could round differently from the reference.
     const end=BigInt(start)+count*BigInt(stride);
     if(end>BigInt(Number.MAX_SAFE_INTEGER)||end< -BigInt(Number.MAX_SAFE_INTEGER))wasmReject('range endpoint outside safe integer range');
     const n=Number(count),idx=slots++,acc=slots++,scope2=new Map(scope);scope2.set(lambda[1][0],idx);
     const beforeSteps=steps;
     const mappedValue=emit(lambda[2],scope2,depth+1);
     if(mappedValue.type!=='f64')wasmReject('map callback must return number');
     const callbackSteps=steps-beforeSteps;
     // Reference: reduce/map/range/lambda/reducer/initial syntax and native invocations,
     // plus range tick, closure invoke/body and reduce invoke for every element.
     // Conservative extra constant accounts for nested expression evaluation.
     steps+=12+range.length+n*(callbackSteps+3)-callbackSteps;
     if(!Number.isSafeInteger(steps)||steps>100000000)wasmReject('fusion reference cost limit');
     depthUsed=Math.max(depthUsed,depth+4);
     optimizations.push({kind:'map-reduce-range fusion',iterations:n,arraysEliminated:2});
     const get=i=>[0x20,...wasmU(i)],set=i=>[0x21,...wasmU(i)],op=wasmOps.get(reducer);
     const cmp=stride>0?0x66:0x65; // index >= stop / index <= stop -> exit
     const bytes=[...wasmF(start),...set(idx),...wasmF(initial),...set(acc),
       0x02,0x40,0x03,0x40,...get(idx),...wasmF(stop),cmp,0x0d,1,
       ...get(acc),...mappedValue.bytes,op[1],0x10,0,...set(acc),
       ...get(idx),...wasmF(stride),0xa0,...set(idx),0x0c,0,0x0b,0x0b,...get(acc)];
     const wat=['f64.const '+start,'local.set '+idx,'f64.const '+initial,'local.set '+acc,
       'block','loop','local.get '+idx,'f64.const '+stop,stride>0?'f64.ge':'f64.le','br_if 1',
       'local.get '+acc,...mappedValue.wat,op[2],'call $check','local.set '+acc,
       'local.get '+idx,'f64.const '+stride,'f64.add','local.set '+idx,'br 0','end','end','local.get '+acc];
     return {bytes,wat,type:'f64'};
   }
   if(head==='@let'){
     if(args.length!==2||!args[0]||typeof args[0]!=='object'||Array.isArray(args[0]))wasmReject('invalid let');
     const scope2=new Map(scope),bytes=[],wat=[];
     for(const [name,value] of Object.entries(args[0])){
       if(!wasmName(name))wasmReject('invalid binding');
       const v=emit(value,scope2,depth+1);
       if(v.type!=='f64')wasmReject('only numeric local bindings supported');
       const i=slots++;scope2.set(name,i);bytes.push(...v.bytes,0x21,...wasmU(i));wat.push(...v.wat,'local.set '+i);
     }
     const v=emit(args[1],scope2,depth+1);return {bytes:[...bytes,...v.bytes],wat:[...wat,...v.wat],type:v.type};
   }
   if(head==='@if'){
     if(args.length!==3)wasmReject('invalid if');
     const c=emit(args[0],scope,depth+1),t=emit(args[1],scope,depth+1),f=emit(args[2],scope,depth+1);
     if(c.type!=='bool'||t.type!==f.type)wasmReject('if requires boolean condition and matching branch types');
     return {bytes:[...c.bytes,0x04,t.type==='bool'?0x7f:0x7c,...t.bytes,0x05,...f.bytes,0x0b],wat:[...c.wat,'if (result '+(t.type==='bool'?'i32':'f64')+')',...t.wat,'else',...f.wat,'end'],type:t.type};
   }
   const op=wasmOps.get(head),cmp=wasmCompare.get(head);
   if(!op&&!cmp||scope.has(head))wasmReject('unsupported or locally shadowed call: '+String(head));
   if(args.length!==(op?op[0]:2))wasmReject('wrong arity: '+head);
   const v=args.map(x=>emit(x,scope,depth+1));if(v.some(x=>x.type!=='f64'))wasmReject('numeric operands required');
   dependencies.add(head);steps++;
   return {bytes:[...v.flatMap(x=>x.bytes),op?op[1]:cmp[0],...(op?[0x10,0]:[])],wat:[...v.flatMap(x=>x.wat),op?op[2]:cmp[1],...(op?['call $check']:[])],type:op?'f64':'bool'};
 };
 let result;
 if(Array.isArray(body)&&body[0]==='@map'){
   const [,lambda,originalRange]=body;
   const range=inputMap?['@range',inputLength]:originalRange;
   if(body.length!==3||!Array.isArray(lambda)||lambda.length!==3||lambda[0]!=='@function'||
      !Array.isArray(lambda[1])||lambda[1].length!==1||!wasmName(lambda[1][0])||
      !Array.isArray(range)||range[0]!=='@range'||range.length<2||range.length>4||
      !range.slice(1).every(Number.isSafeInteger))wasmReject('array compiler requires unary lambda and literal integer range');
   for(const name of (inputMap?['@map']:['@map','@range'])){
     if(env.has(name))wasmReject('locally shadowed array operation: '+name);
     dependencies.add(name);
   }
   const rs=range.slice(1),[start,stop,stride]=rs.length===1?[0,rs[0],1]:rs.length===2?[rs[0],rs[1],1]:rs;
   if(!stride)wasmReject('zero range stride');
   const dist=stride>0?BigInt(stop)-BigInt(start):BigInt(start)-BigInt(stop),step=BigInt(Math.abs(stride));
   const count=dist<=0n?0n:(dist+step-1n)/step;
   if(count>1000000n)wasmReject('array length limit');
   const end=BigInt(start)+count*BigInt(stride);
   if(end>BigInt(Number.MAX_SAFE_INTEGER)||end< -BigInt(Number.MAX_SAFE_INTEGER))wasmReject('range endpoint outside safe integer range');
   arrayLength=Number(count);
   const idx=slots++,offset=slots++,scope=new Map(env),valueSlot=inputMap?slots++:idx;scope.set(lambda[1][0],valueSlot);
   const v=emit(lambda[2],scope,1);
   if(v.type!=='f64')wasmReject('array compiler requires numeric callback result');
   steps=12+range.length+arrayLength*(steps+2);
   if(!Number.isSafeInteger(steps)||steps>100000000)wasmReject('array reference cost limit');
   depthUsed=Math.max(depthUsed,3);
   const get=i=>[0x20,...wasmU(i)],set=i=>[0x21,...wasmU(i)];
   const cmp=stride>0?0x66:0x65;
   const load=inputMap?[...get(offset),...(sharedInput?[...get(0),0xa0]:[]),0xaa,0x2b,3,0,...set(valueSlot)]:[];
   const loadWat=inputMap?['local.get '+offset,...(sharedInput?['local.get 0','f64.add']:[]),'i32.trunc_f64_s','f64.load','local.set '+valueSlot]:[];
   const dest=[...get(offset),...(inputMap?[...(sharedInput?get(1):wasmF(inputBytes)),0xa0]:[]),0xaa];
   const destWat=['local.get '+offset,...(inputMap?[sharedInput?'local.get 1':'f64.const '+inputBytes,'f64.add']:[]),'i32.trunc_f64_s'];
   // Byte offset is a bounded f64 counter, converted to i32 for memory store.
   result={type:'f64',bytes:[...wasmF(start),...set(idx),...wasmF(0),...set(offset),
     0x02,0x40,0x03,0x40,...get(idx),...wasmF(stop),cmp,0x0d,1,
     ...load,...dest,...v.bytes,0x39,3,0,
     ...get(idx),...wasmF(stride),0xa0,...set(idx),
     ...get(offset),...wasmF(8),0xa0,...set(offset),0x0c,0,0x0b,0x0b,...wasmF(arrayLength)],
     wat:['f64.const '+start,'local.set '+idx,'f64.const 0','local.set '+offset,
     'block','loop','local.get '+idx,'f64.const '+stop,stride>0?'f64.ge':'f64.le','br_if 1',
     ...loadWat,...destWat,...v.wat,'f64.store',
     'local.get '+idx,'f64.const '+stride,'f64.add','local.set '+idx,
     'local.get '+offset,'f64.const 8','f64.add','local.set '+offset,'br 0','end','end','f64.const '+arrayLength]};
   optimizations.push({kind:inputMap?'map-input linear memory':'map-range linear memory',iterations:arrayLength,arraysEliminated:inputMap?0:1});
   // Keep the scalar loop as the tail. A vector loop handles complete pairs.
   // The vector scratch local follows all f64 locals, including callback lets.
   const temp=slots;
   const vector=!inputMap&&simd&&arrayLength>=2?wasmVectorExpression(lambda[2],scope,idx,stride,temp):null;
   if(vector){
     vectorLocal=true;
     const pairs=Math.floor(arrayLength/2),pairBytes=pairs*16;
     const prefix=[0x02,0x40,0x03,0x40,...get(offset),...wasmF(pairBytes),0x66,0x0d,1,
       ...get(offset),0xaa,...vector.bytes,...wasmSimd(11,3,0),
       ...get(idx),...wasmF(stride),0xa0,...wasmF(stride),0xa0,...set(idx),
       ...get(offset),...wasmF(16),0xa0,...set(offset),0x0c,0,0x0b,0x0b];
     // Initialization is two f64.const/local.set pairs; splice before scalar loop.
     const init=[...wasmF(start),...set(idx),...wasmF(0),...set(offset)];
     result.bytes.splice(init.length,0,...prefix);
     result.wat.splice(4,0,'block','loop','local.get '+offset,'f64.const '+pairBytes,'f64.ge','br_if 1',
       'local.get '+offset,'i32.trunc_f64_s',...vector.wat,'v128.store align=8',
       'local.get '+idx,'f64.const '+stride,'f64.add','f64.const '+stride,'f64.add','local.set '+idx,
       'local.get '+offset,'f64.const 16','f64.add','local.set '+offset,'br 0','end','end');
     optimizations.push({kind:'f64x2 SIMD',iterations:pairs,arraysEliminated:0,lanes:2,scalarTail:arrayLength%2});
   }
 }else result=emit(body,env);
 const type=result.type==='bool'?0x7f:0x7c;
 const paramCount=params.length+(sharedInput?1:0);
 const locals=slots-paramCount;
 const typeSection=[2,0x60,1,0x7c,1,0x7c,0x60,...wasmU(paramCount),...Array(paramCount).fill(0x7c),1,type];
 const localDecl=[Number(locals>0)+Number(vectorLocal),...(locals?[...wasmU(locals),0x7c]:[]),...(vectorLocal?[1,0x7b]:[])];
 const helper=[0,...wasmCheck],fnBody=[...localDecl,...result.bytes,0x0b];
 const pages=arrayLength===null?0:Math.max(1,Math.ceil((arrayLength*8+inputBytes)/65536));
 const memory=sharedInput||arrayLength===null?[]:wasmSection(5,[1,1,...wasmU(pages),...wasmU(pages)]);
 const exports=sharedInput||arrayLength===null?[1,3,114,117,110,0,1]:[2,3,114,117,110,0,1,6,109,101,109,111,114,121,2,0];
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,...wasmSection(1,typeSection),...(sharedInput?wasmSection(2,[1,3,101,110,118,6,109,101,109,111,114,121,2,0,0]):[]),...wasmSection(3,[2,0,1]),...memory,...wasmSection(7,exports),...wasmSection(10,[2,...wasmU(helper.length),...helper,...wasmU(fnBody.length),...fnBody])]);
 const wat=['(module',...(sharedInput?['  (import "env" "memory" (memory 0))']:arrayLength===null?[]:['  (memory (export "memory") '+pages+' '+pages+')']),'  (func $check (param f64) (result f64)',
 '    local.get 0 local.get 0 f64.ne',
 '    local.get 0 f64.abs f64.const '+Number.MAX_VALUE+' f64.gt i32.or',
 '    local.get 0 local.get 0 f64.trunc f64.eq',
 '    local.get 0 f64.abs f64.const '+Number.MAX_SAFE_INTEGER+' f64.gt i32.and i32.or',
 '    if unreachable end local.get 0)',
 '  (func (export "run") '+Array(paramCount).fill('(param f64)').join(' ')+' (result '+(type===0x7f?'i32':'f64')+')',
 ...(locals?['    (local '+Array(locals).fill('f64').join(' ')+')']:[]),...(vectorLocal?['    (local v128)']:[]),
 ...result.wat.map(x=>'    '+x),'  )',')'].join('\n');
 return {binary,wat,parameters:params.slice(),dependencies:[...dependencies],resultType:result.type,maxSteps:steps,maxDepth:depthUsed,optimizations,arrayLength,simd:vectorLocal,inputLength,inputBytes,sharedInput};
}
export function instantiateWasm(compiled){
 const module=new WebAssembly.Module(compiled.binary),instance=new WebAssembly.Instance(module,{});
 return {module,run(...args){
   if(compiled.inputLength!==null&&compiled.inputLength!==undefined){
     if(args.length!==1||!(Array.isArray(args[0])||args[0] instanceof Float64Array)||args[0].length!==compiled.inputLength)throw new TypeError('WASM requires fixed-length numeric array');
     const input=args[0],view=new DataView(instance.exports.memory.buffer);
     for(let i=0;i<input.length;i++){if(!wasmNumeric(input[i]))throw new TypeError('WASM requires finite input elements');view.setFloat64(i*8,input[i],true);}
     args=[0];
   }else if(args.length!==compiled.parameters.length||!args.every(wasmNumeric))throw new TypeError('WASM requires finite numeric positional arguments');
   const r=instance.exports.run(...args);
   if(compiled.arrayLength!==null&&compiled.arrayLength!==undefined){
     if(r!==compiled.arrayLength)throw new Error('invalid array length');
     const view=new DataView(instance.exports.memory.buffer);
     return Array.from({length:compiled.arrayLength},(_,i)=>view.getFloat64((compiled.inputBytes??0)+i*8,true));
   }
   return compiled.resultType==='bool'?!!r:r;
 }};
}
// Safe Studio execution: only closed pure expressions; compare current operator
// identities to the original runtime. Unsupported or trapped cases go through
// the reference interpreter to preserve its precise errors and dynamic semantics.
export function runWasmExpression(ast,vm,original,{strict=false}={}){
 let compiled=null;
 try{
   const start=performance.now();
   if(Array.isArray(ast)&&ast[0]==='@function')wasmReject('standalone function: use compiler API');
   let inputArgs=[],inputOptions={};
   let target=ast;
   if(Array.isArray(ast)&&ast.length===3&&ast[0]==='@map'){
     const source=ast[2];
     const data=Array.isArray(source)?source:typeof source==='string'&&source.startsWith('@')?vm.global.values.get(source):null;
     if(Array.isArray(data)&&data.length<=1000000&&data.every(wasmNumeric)){
       // Fresh synthetic binder, never referenced by the user's callback.
       let name='@__wasm_input';while(JSON.stringify(ast[1]).includes(name))name+='_';
       target=['@function',[name],['@map',ast[1],name]];
       inputOptions={inputLength:data.length};inputArgs=[data];
     }
   }
   compiled=compileWasm(target,inputOptions);
   if(compiled.dependencies.some(n=>vm.global.values.get(n)!==original.get(n)||!original.has(n)))wasmReject('operator binding changed');
   if(compiled.maxSteps>vm.maxSteps||compiled.maxDepth>vm.maxDepth)wasmReject('reference resource limit may be exceeded');
   if(typeof WebAssembly==='undefined')wasmReject('WebAssembly unavailable');
   let executable;
   try{executable=instantiateWasm(compiled);}catch(e){if(!compiled.simd||!(e instanceof WebAssembly.CompileError))throw e;compiled=compileWasm(target,{...inputOptions,simd:false});executable=instantiateWasm(compiled);}
   const compileMs=performance.now()-start;
   const t=performance.now(),value=executable.run(...inputArgs),runMs=performance.now()-t;
   // Numeric subset has no observable bindings or logic variables.
   vm.steps=compiled.maxSteps;vm.global.scope=new Map();
   return {value,backend:'wasm',compiled,compileMs,runMs};
 }catch(e){
   if(strict&&e instanceof WasmUnsupported)throw e;
   if(!(e instanceof WasmUnsupported||(typeof WebAssembly!=='undefined'&&(e instanceof WebAssembly.RuntimeError||e instanceof WebAssembly.CompileError||e instanceof WebAssembly.LinkError))))throw e;
   return {value:vm.eval(ast),backend:'interpreter',reason:e.message};
 }
}

export function compileTensorReduction(length,operator){
 const op=wasmOps.get(operator);
 if(!op||op[0]!==2||!Number.isSafeInteger(length)||length<1||length>2000000)wasmReject('unsupported tensor reduction');
 // params: input byte offset, initial f64. locals: index (f64), accumulator.
 const get=i=>[0x20,i],set=i=>[0x21,i];
 const body=[1,2,0x7c,...wasmF(0),...set(2),...get(1),...set(3),
   0x02,0x40,0x03,0x40,...get(2),...wasmF(length),0x66,0x0d,1,
   ...get(3),...get(0),...get(2),...wasmF(8),0xa2,0xa0,0xaa,0x2b,3,0,
   op[1],0x10,0,...set(3),...get(2),...wasmF(1),0xa0,...set(2),0x0c,0,0x0b,0x0b,...get(3),0x0b];
 const helper=[0,...wasmCheck];
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,
   ...wasmSection(1,[2,0x60,1,0x7c,1,0x7c,0x60,2,0x7c,0x7c,1,0x7c]),
   ...wasmSection(2,[1,3,101,110,118,6,109,101,109,111,114,121,2,0,0]),
   ...wasmSection(3,[2,0,1]),...wasmSection(7,[1,3,114,117,110,0,1]),
   ...wasmSection(10,[2,...wasmU(helper.length),...helper,...wasmU(body.length),...body])]);
 return {binary,instantiate:memory=>new WebAssembly.Instance(new WebAssembly.Module(binary),{env:{memory}}).exports.run};
}
