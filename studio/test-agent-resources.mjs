import assert from 'node:assert/strict';
import {createAgentResources} from './agent-harness.mjs';
const effects=[];
const policy={readPaths:['input.txt'],createPaths:['out.txt'],urls:['https://example.com/data'],maxBytes:8,maxCalls:12};
const deps={
  readFile:async p=>{effects.push(['read',p]);return 'hello';},
  writeNewFile:async(p,v)=>{effects.push(['create',p,v]);},
  fetchImpl:async(url,options)=>{
    effects.push(['fetch',url,options]);
    return new Response('hello');
  }
};
const r=createAgentResources(policy,deps);
assert.deepEqual(await r.call({operation:'read_file',path:'input.txt'}),{content:'hello'});
assert.deepEqual(await r.call({operation:'create_file',path:'out.txt',content:'ok'}),{created:'out.txt'});
assert.deepEqual(await r.call({operation:'https_get',url:'https://example.com/data'}),{content:'hello'});
assert.equal(effects[2][2].credentials,'omit');
assert.equal(effects[2][2].redirect,'error');
assert.equal(effects[2][2].method,'GET');
for(const args of [
 {operation:'read_file',path:'../input.txt'},
 {operation:'read_file',path:'secret.txt'},
 {operation:'create_file',path:'out.txt',content:'123456789'},
 {operation:'https_get',url:'https://example.com/data?secret=x'},
 {operation:'https_get',url:'http://example.com/data'},
 {operation:'unknown'}
])await assert.rejects(r.call(args));
assert.equal(effects.length,3);
assert.equal(r.audit.filter(a=>a.decision==='DENIED').length,6);
assert.ok(!JSON.stringify(r.audit).includes('hello'));
assert.throws(()=>createAgentResources({...policy,readPaths:['../x']},deps));
assert.throws(()=>createAgentResources({...policy,urls:['https://user:pass@example.com/']},deps));
assert.throws(()=>createAgentResources({...policy,maxBytes:0},deps));
const budget=createAgentResources({...policy,maxCalls:1},deps);
await budget.call({operation:'read_file',path:'input.txt'});
await assert.rejects(budget.call({operation:'read_file',path:'input.txt'}),/budget/);
const large=createAgentResources(policy,{...deps,fetchImpl:async()=>new Response('123456789')});
await assert.rejects(large.call({operation:'https_get',url:policy.urls[0]}),/limit/);
const aborted=new AbortController();aborted.abort();
await assert.rejects(createAgentResources(policy,{...deps,signal:aborted.signal}).call({operation:'read_file',path:'input.txt'}),/Stopped/);
console.log('Real resource tests passed');
