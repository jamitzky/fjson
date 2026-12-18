// Optional source and JSON Schema subset validation. Never evaluates FJSON.
import { parseJson } from './fjson.mjs';
import { lookupDoku } from './registry.mjs';

export const validationApi = (() => {
  const special = new Set(['@quote','@function','@let','@letrec','@if','@and','@or','@try','@apply']);
  const name = x => typeof x === 'string' && x.length > 1 && x[0] === '@';
  const binding = x => name(x) && !special.has(x);
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(x));
  const pointer = (p,k) => p+'/'+String(k).replace(/~/g,'~0').replace(/\//g,'~1');
  const diag = (code, instancePath, message, severity='error') => ({code, instancePath, message, severity});
  const report = diagnostics => ({status:diagnostics.some(d=>d.severity==='error')?'invalid':
    diagnostics.length?'undetermined':'valid', diagnostics});
  const arityOK = (a,n) => a===null || (Array.isArray(a)?a.includes(n):a===n);
  function jsonBoundary(value,maxDepth,maxNodes) {
    const active=new Set();let remaining=maxNodes;
    function walk(v,d){
      if(d>maxDepth||--remaining<0)throw Error('Validation resource limit exceeded');
      if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return;
      if(!Array.isArray(v)&&!object(v))throw Error('Not a JSON value');
      if(active.has(v))throw Error('Cyclic JSON value');
      active.add(v);
      for(const child of Array.isArray(v)?v:Object.values(v))walk(child,d+1);
      active.delete(v);
    }
    walk(value,0);
  }
  function validateProgram(value, {bindings=[], maxDepth=150, maxNodes=100000}={}) {
    const ds=[], root=new Map(lookupDoku().filter(n=>!special.has(n)).map(n=>[n,{arity:lookupDoku(n).arity, name:n}]));
    for(const n of bindings) root.set(n,null);
    let remaining=maxNodes;
    const add=(...args)=>{if(ds.length<100)ds.push(diag(...args));};
    function visit(node,path,env,depth) {
      if(depth>maxDepth || --remaining<0) throw new RangeError();
      if(typeof node==='string') {
        if(node==='@') add('reference',path,'Invalid reference @');
        else if(name(node)) {
          if(!env.has(node)) add('unresolved',path,'Unknown binding '+node,'warning');
          return env.get(node)??null;
        }
        return null;
      }
      if(node===null || typeof node==='boolean' || typeof node==='number') {
        if(typeof node==='number'&&!Number.isFinite(node))add('number',path,'Non-finite number');
        return null;
      }
      if(object(node)) {
        const keys=Object.keys(node);
        if(keys.some(k=>k.startsWith('@'))) {
          if(!keys.every(binding)) {add('bindings',path,'Mixed or invalid declaration keys');return null;}
          for(const k of keys)env.set(k,visit(node[k],pointer(path,k),env,depth+1));
        } else for(const k of keys) visit(node[k],pointer(path,k),new Map(env),depth+1);
        return null;
      }
      if(!Array.isArray(node)){add('value',path,'Not a JSON value');return null;}
      if(!node.length)return null;
      const head=node[0];
      if(special.has(head)) {
        if(!arityOK(lookupDoku(head).arity,node.length-1)) {
          add('arity',path,'Wrong number of operands for '+head);return null;
        }
        if(head==='@quote')return null;
        if(head==='@function') {
          const params=node[1], names=Array.isArray(params)?params:object(params)?Object.keys(params):[];
          if(!(Array.isArray(params)||object(params)) || !names.every(binding) || new Set(names).size!==names.length) {
            add('parameters',pointer(path,1),'Expected distinct non-reserved @ names');return null;
          }
          if(object(params))for(const k of names)visit(params[k],pointer(pointer(path,1),k),new Map(env),depth+1);
          const local=new Map(env);for(const n of names)local.set(n,null);
          visit(node[2],pointer(path,2),local,depth+1);
          return {range:[Array.isArray(params)?names.length:0,names.length]};
        }
        if(head==='@let'||head==='@letrec') {
          const b=node[1];
          if(!object(b)||!Object.keys(b).every(binding)){add('bindings',pointer(path,1),'Expected binding object');return null;}
          const local=new Map(env), names=Object.keys(b);
          if(head==='@letrec')for(const k of names)local.set(k,null);
          for(const k of names)local.set(k,visit(b[k],pointer(pointer(path,1),k),local,depth+1));
          return visit(node[2],pointer(path,2),local,depth+1);
        }
        for(let i=1;i<node.length;i++)visit(node[i],pointer(path,i),new Map(env),depth+1);
        if(head==='@apply')add('dynamic',path,'Dynamic call requires runtime checks','warning');
        return null;
      }
      if(head==='@')add('reference',pointer(path,0),'Invalid reference @');
      if(name(head)) {
        const sig=env.get(head), n=node.length-1;
        if(!env.has(head))add('unresolved',pointer(path,0),'Unknown binding '+head,'warning');
        else if(sig?.range) {
          if(n<sig.range[0]||n>sig.range[1])add('arity',path,'Wrong number of arguments for '+head);
        } else if(sig) {
          if(!arityOK(sig.arity,n))add('arity',path,'Wrong number of arguments for '+head);
        } else add('dynamic',path,'Callable value requires runtime checks','warning');
        if(sig?.name) {
          const params=lookupDoku(sig.name).parameters;
          for(let i=1;i<node.length&&i<=params.length;i++){
            const arg=node[i], expected=params[i-1];
            if(typeof arg==='string'&&(arg.startsWith('@')||/^![A-Z][A-Za-z0-9_]*$/.test(arg)))continue;
            const actual=typeof arg==='boolean'?'Boolean':typeof arg==='number'?'Number':
              typeof arg==='string'?'String':arg===null?'Null':null;
            if(actual&&['Number','String','Boolean'].includes(expected)&&actual!==expected)
              add('type',pointer(path,i),'Expected '+expected);
          }
        }
        for(let i=1;i<node.length;i++)visit(node[i],pointer(path,i),new Map(env),depth+1);
      } else for(let i=0;i<node.length;i++)visit(node[i],pointer(path,i),new Map(env),depth+1);
      return null;
    }
    try{jsonBoundary(value,maxDepth,maxNodes);}catch(e){return report([diag('jsonValue','',e.message)]);}
    try{visit(value,'',root,0);}catch(e){if(!(e instanceof RangeError))throw e;add('limit','','Validation resource limit exceeded');}
    return report(ds);
  }
  function validateSource(source,options) {
    let v;try{v=parseJson(source);}catch(e){return report([diag('json','',e.message)]);}
    return validateProgram(v,options);
  }
  const keywords=new Set(['$schema','$id','$defs','$ref','title','description','type','enum','const',
    'minimum','maximum','exclusiveMinimum','exclusiveMaximum','minLength','maxLength','minItems',
    'maxItems','items','properties','required','additionalProperties','minProperties','maxProperties',
    'allOf','anyOf','oneOf','not','prefixItems']);
  const types=new Set(['null','boolean','object','array','number','integer','string']);
  const matches=(v,t)=>({null:v===null,boolean:typeof v==='boolean',object:object(v),
    array:Array.isArray(v),number:typeof v==='number'&&Number.isFinite(v),
    integer:Number.isInteger(v),string:typeof v==='string'})[t];
  const equal=(a,b)=>{
    if(a===b)return true;
    if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
    if(object(a)&&object(b))return Object.keys(a).length===Object.keys(b).length&&
      Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
    return false;
  };
  function validateData(value,schema,{maxDepth=100,maxNodes=100000}={}) {
    let remaining=maxNodes;
    const tick=d=>{if(d>maxDepth||--remaining<0)throw Error('Validation resource limit exceeded');};
    const resolve=ref=>{
      if(typeof ref!=='string'||!(ref==='#'||ref.startsWith('#/')))throw Error('Only local JSON Pointer references are supported');
      let t=schema;
      if(ref!=='#')for(const raw of ref.slice(2).split('/')){
        const k=raw.replace(/~1/g,'/').replace(/~0/g,'~');
        if(!object(t)||!Object.hasOwn(t,k))throw Error('Unresolved schema reference '+ref);
        t=t[k];
      }
      return t;
    };
    function check(s,d,seen) {
      tick(d);
      if(typeof s==='boolean')return;
      if(!object(s))throw Error('Schema must be an object or boolean');
      if(seen.has(s))return;seen.add(s);
      const unknown=Object.keys(s).filter(k=>!keywords.has(k)).sort();
      if(unknown.length)throw Error('Unsupported schema keyword '+unknown[0]);
      if('$schema' in s&&s.$schema!=='https://json-schema.org/draft/2020-12/schema')throw Error('Unsupported schema dialect');
      if('$id' in s&&(d!==0||typeof s.$id!=='string'))throw Error('Only a root string $id is supported');
      if('$ref' in s)check(resolve(s.$ref),d+1,seen);
      if('type' in s){
        const ts=Array.isArray(s.type)?s.type:[s.type];
        if(!ts.length||!ts.every(t=>types.has(t)))throw Error('Invalid schema type');
      }
      if('enum' in s&&(!Array.isArray(s.enum)||!s.enum.length))throw Error('Invalid enum');
      for(const k of ['minimum','maximum','exclusiveMinimum','exclusiveMaximum'])
        if(k in s&&!matches(s[k],'number'))throw Error('Invalid '+k);
      for(const k of ['minLength','maxLength','minItems','maxItems','minProperties','maxProperties'])
        if(k in s&&(!Number.isInteger(s[k])||s[k]<0))throw Error('Invalid '+k);
      if('required' in s&&(!Array.isArray(s.required)||!s.required.every(k=>typeof k==='string')||
        new Set(s.required).size!==s.required.length))throw Error('Invalid required');
      for(const k of ['properties','$defs'])if(k in s){
        if(!object(s[k]))throw Error('Invalid '+k);
        for(const child of Object.values(s[k]))check(child,d+1,seen);
      }
      for(const k of ['items','additionalProperties','not'])if(k in s)check(s[k],d+1,seen);
      for(const k of ['allOf','anyOf','oneOf','prefixItems'])if(k in s){
        if(!Array.isArray(s[k])||!s[k].length)throw Error('Invalid '+k);
        for(const child of s[k])check(child,d+1,seen);
      }
    }
    function evaluate(v,s,p,d) {
      tick(d);const errors=[];
      const fail=(c,m)=>{if(errors.length<100)errors.push(diag(c,p,m));};
      if(s===true)return errors;
      if(s===false){fail('falseSchema','Value is forbidden');return errors;}
      if('$ref' in s)errors.push(...evaluate(v,resolve(s.$ref),p,d+1));
      if('type' in s&&!(Array.isArray(s.type)?s.type:[s.type]).some(t=>matches(v,t))){fail('type','Unexpected value type');return errors;}
      if('const' in s&&!equal(v,s.const))fail('const','Value differs from const');
      if('enum' in s&&!s.enum.some(x=>equal(v,x)))fail('enum','Value is not in enum');
      if(matches(v,'number'))for(const [k,bad] of [
        ['minimum',x=>v<x],['maximum',x=>v>x],['exclusiveMinimum',x=>v<=x],['exclusiveMaximum',x=>v>=x]])
        if(k in s&&bad(s[k]))fail(k,'Number violates '+k);
      for(const [ok,n,lo,hi] of [
        [typeof v==='string',typeof v==='string'?[...v].length:0,'minLength','maxLength'],
        [Array.isArray(v),Array.isArray(v)?v.length:0,'minItems','maxItems'],
        [object(v),object(v)?Object.keys(v).length:0,'minProperties','maxProperties']]){
        if(ok&&lo in s&&n<s[lo])fail(lo,'Too few elements');
        if(ok&&hi in s&&n>s[hi])fail(hi,'Too many elements');
      }
      if(Array.isArray(v)&&'prefixItems' in s)for(let i=0;i<Math.min(v.length,s.prefixItems.length);i++){
        errors.push(...evaluate(v[i],s.prefixItems[i],pointer(p,i),d+1));if(errors.length)return errors.slice(0,100);
      }
      if(Array.isArray(v)&&'items' in s)for(let i=(s.prefixItems??[]).length;i<v.length;i++){
        errors.push(...evaluate(v[i],s.items,pointer(p,i),d+1));if(errors.length>=100)break;
      }
      if(object(v)){
        for(const k of s.required??[])if(!Object.hasOwn(v,k))fail('required','Missing property '+k);
        for(const [k,item] of Object.entries(v)){
          const child=Object.hasOwn(s.properties??{},k)?s.properties[k]:(s.additionalProperties??true);
          errors.push(...evaluate(item,child,pointer(p,k),d+1));if(errors.length>=100)break;
        }
      }
      for(const k of ['allOf','anyOf','oneOf'])if(k in s){
        const results=[];let count=0;
        for(const child of s[k]){
          const r=evaluate(v,child,p,d+1);results.push(r);if(!r.length)count++;
          if((k==='anyOf'&&count)||(k==='oneOf'&&count>1))break;
        }
        if(k==='allOf')for(const r of results)errors.push(...r);
        else if((k==='anyOf'&&!count)||(k==='oneOf'&&count!==1))fail(k,'Value does not satisfy '+k);
      }
      if('not' in s&&!evaluate(v,s.not,p,d+1).length)fail('not','Value satisfies forbidden schema');
      return errors.slice(0,100);
    }
    try{jsonBoundary(schema,maxDepth,maxNodes);jsonBoundary(value,maxDepth,maxNodes);check(schema,0,new Set());return report(evaluate(value,schema,'',0));}
    catch(e){return report([diag('schema','',e instanceof RangeError?'Validation resource limit exceeded':e.message)]);}
  }
  return {validateProgram,validateSource,validateData};
})();
export const {validateProgram,validateSource,validateData} = validationApi;
