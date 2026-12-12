// SPDX-License-Identifier: GPL-3.0-only
// Conservative J array specialization into the existing FJSON WASM numeric subset.
// No J runtime rewriting, no change to interpreter bindings or J semantics.
import { compileWasm, instantiateWasm, WasmUnsupported } from './compiler.mjs';

const reject=message=>{throw new WasmUnsupported(message);};
const unary=a=>Array.isArray(a)&&a.length===3&&a[0]==='@function'&&Array.isArray(a[1])&&a[1].length===1;
function lowerNumericJ(ast){
 if(!Array.isArray(ast))reject('Expected a J array expression');
 // A J modifier returns a closure; a pure call needs a lexical binding in core FJSON.
 if(ast[0]==='@let'&&ast.length===3&&ast[1]&&typeof ast[1]==='object'&&!Array.isArray(ast[1])&&Object.keys(ast[1]).length===1){
  const [name]=Object.keys(ast[1]),definition=ast[1][name],body=ast[2];
  if(Array.isArray(definition)&&definition[0]==='@each@j'&&definition.length===2&&unary(definition[1])&&Array.isArray(body)&&body.length===2&&body[0]===name)
   return ['@map',definition[1],body[1]];
 }
 // j.each(f)(xs) or rankApply(f,0,xs) are elementwise.
 if(ast.length===2&&Array.isArray(ast[0])&&ast[0][0]==='@each@j'&&ast[0].length===2){
  if(!unary(ast[0][1]))reject('J each requires a unary numeric function');
  return ['@map',ast[0][1],ast[1]];
 }
 if(ast.length===4&&ast[0]==='@rankApply@j'&&ast[2]===0){
  if(!unary(ast[1]))reject('J rankApply requires a unary numeric function');
  return ['@map',ast[1],ast[3]];
 }
 reject('J expression is not in the supported WASM array subset');
}
export function specializeJWasm(ast){
 const lowered=lowerNumericJ(ast);
 // The backend verifies shape, lengths, numeric bounds, SIMD and resource limits.
 // Do not compile a program with dynamic operator rebinding through this direct API.
 const compiled=compileWasm(lowered);
 return Object.freeze({lowered,compiled,backend:compiled.simd?'wasm-simd':'wasm-f64',
  optimizations:[{kind:'J array specialization',operator:ast[0]==='@rankApply@j'?'rankApply':'each'},...compiled.optimizations]});
}
export function runSpecializedJWasm(ast){
 const plan=specializeJWasm(ast);
 return {value:instantiateWasm(plan.compiled).run(),backend:plan.backend,optimizations:plan.optimizations};
}
