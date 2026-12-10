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
export function compileWasm(ast,{maxNodes=4096,maxDepth=128}={}){
 let params=[],body=ast;
 if(Array.isArray(ast)&&ast[0]==='@function'){
   if(ast.length!==3||!Array.isArray(ast[1])||!ast[1].every(wasmName)||new Set(ast[1]).size!==ast[1].length||ast[1].length>64)wasmReject('numeric functions require distinct positional parameters (max 64)');
   params=ast[1];body=ast[2];
 }
 let slots=params.length,nodes=0,steps=0,depthUsed=0;
 const dependencies=new Set(),env=new Map(params.map((n,i)=>[n,i]));
 const emit=(expr,scope,depth=0)=>{
   if(++nodes>maxNodes||depth>maxDepth)wasmReject('compiler size/depth limit');
   depthUsed=Math.max(depthUsed,depth);steps++;
   if(wasmNumeric(expr))return {bytes:wasmF(expr),wat:['f64.const '+String(expr)],type:'f64'};
   if(typeof expr==='boolean')return {bytes:[0x41,expr?1:0],wat:['i32.const '+Number(expr)],type:'bool'};
   if(typeof expr==='string'&&scope.has(expr)){const i=scope.get(expr);return {bytes:[0x20,...wasmU(i)],wat:['local.get '+i],type:'f64'};}
   if(!Array.isArray(expr)||!expr.length)wasmReject('unsupported value or free reference');
   const [head,...args]=expr;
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
 const result=emit(body,env);
 const type=result.type==='bool'?0x7f:0x7c;
 const locals=slots-params.length;
 const typeSection=[2,0x60,1,0x7c,1,0x7c,0x60,...wasmU(params.length),...params.map(()=>0x7c),1,type];
 const helper=[0,...wasmCheck],fnBody=[...(locals?[1,...wasmU(locals),0x7c]:[0]),...result.bytes,0x0b];
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,...wasmSection(1,typeSection),...wasmSection(3,[2,0,1]),...wasmSection(7,[1,3,114,117,110,0,1]),...wasmSection(10,[2,...wasmU(helper.length),...helper,...wasmU(fnBody.length),...fnBody])]);
 const wat=['(module','  (func $check (param f64) (result f64)',
 '    local.get 0 local.get 0 f64.ne',
 '    local.get 0 f64.abs f64.const '+Number.MAX_VALUE+' f64.gt i32.or',
 '    local.get 0 local.get 0 f64.trunc f64.eq',
 '    local.get 0 f64.abs f64.const '+Number.MAX_SAFE_INTEGER+' f64.gt i32.and i32.or',
 '    if unreachable end local.get 0)',
 '  (func (export "run") '+params.map(()=>'(param f64)').join(' ')+' (result '+(type===0x7f?'i32':'f64')+')',
 ...(locals?['    (local '+Array(locals).fill('f64').join(' ')+')']:[]),
 ...result.wat.map(x=>'    '+x),'  )',')'].join('\n');
 return {binary,wat,parameters:params.slice(),dependencies:[...dependencies],resultType:result.type,maxSteps:steps,maxDepth:depthUsed};
}
export function instantiateWasm(compiled){
 const module=new WebAssembly.Module(compiled.binary),instance=new WebAssembly.Instance(module,{});
 return {module,run(...args){
   if(args.length!==compiled.parameters.length||!args.every(wasmNumeric))throw new TypeError('WASM requires finite numeric positional arguments');
   const r=instance.exports.run(...args);return compiled.resultType==='bool'?!!r:r;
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
   compiled=compileWasm(ast);
   if(compiled.dependencies.some(n=>vm.global.values.get(n)!==original.get(n)||!original.has(n)))wasmReject('operator binding changed');
   if(compiled.maxSteps>vm.maxSteps||compiled.maxDepth>vm.maxDepth)wasmReject('reference resource limit may be exceeded');
   if(typeof WebAssembly==='undefined')wasmReject('WebAssembly unavailable');
   const executable=instantiateWasm(compiled),compileMs=performance.now()-start;
   const t=performance.now(),value=executable.run(),runMs=performance.now()-t;
   // Numeric subset has no observable bindings or logic variables.
   vm.steps=compiled.maxSteps;
   return {value,backend:'wasm',compiled,compileMs,runMs};
 }catch(e){
   if(strict&&e instanceof WasmUnsupported)throw e;
   if(!(e instanceof WasmUnsupported||(typeof WebAssembly!=='undefined'&&(e instanceof WebAssembly.RuntimeError||e instanceof WebAssembly.CompileError||e instanceof WebAssembly.LinkError))))throw e;
   return {value:vm.eval(ast),backend:'interpreter',reason:e.message};
 }
}
