import assert from 'node:assert/strict';
import {run} from './runtime.mjs';

// Prototype for a single for expression with comma-separated statements.
// Split only outside strings and nested delimiters.
function parts(s) {
  let depth=0, start=0, out=[];
  for(const m of s.matchAll(/"(?:\\.|[^"\\])*"|[()[\]{},]/g)) {
    if(m[0].startsWith('"')) continue;
    if(m[0]===',') {
      if(!depth) {out.push(s.slice(start,m.index).trim());start=m.index+1;}
    } else depth+='([{'.includes(m[0])?1:-1;
  }
  out.push(s.slice(start).trim());
  return out.filter(Boolean);
}
export function lowerFor(source) {
  const m=source.match(/^\s*for\s+([A-Za-z_]\w*)\s+in\s+(.+?)\s+do\s+(.+?)\s+end\s*(?:~\s*\{(.*)\})?\s*$/s);
  if(!m) throw Error('Expected for name in expression do body end');
  const [,item,items,body,init='']=m;
  const bindings=parts(init);
  const names=bindings.map(b=>{
    const match=b.match(/^([A-Za-z_]\w*)\s*:=/);
    if(!match) throw Error('Expected state binding');
    return match[1];
  });
  if(new Set(names).size!==names.length || names.includes(item)) throw Error('Duplicate state name');
  let state='__state';while(source.includes(state)) state+='_';
  const record=names.length?'{'+names.map(x=>JSON.stringify(x)+':'+x).join(',')+'}':'null';
  let step=parts(body).reduceRight((tail,statement)=>{
    const a=statement.match(/^([A-Za-z_]\w*)\s*:=\s*(.+)$/s);
    return a?'let({'+a[1]+':='+a[2]+'},'+tail+')':'do '+statement+', '+tail+' end';
  },record);
  const unpack=names.length?'let({'+names.map(x=>x+':='+state+'["'+x+'"]').join(',')+'},'+step+')':step;
  const initial=names.length?'{'+names.map(x=>JSON.stringify(x)+':'+x).join(',')+'}':'null';
  const fold='reduce(('+state+','+item+') -> '+unpack+','+items+','+initial+')';
  return names.length?'let({'+init+'},'+fold+')':fold;
}
assert.deepEqual(run(lowerFor('for x in [1,2,3,4,5] do s := s+x, p := p*x end ~ {s := 0, p := 1}')), {s:15,p:120});
assert.deepEqual(run(lowerFor('for x in [] do s := s+x end ~ {s := 7}')), {s:7});
assert.deepEqual(run(lowerFor('for x in range(20) do t := a+b, a := b, b := t end ~ {a := 0, b := 1}')), {a:6765,b:10946});
let lines=[];
run(lowerFor('for x in [1,2,3] do print@dom(x^2) end'),x=>lines.push(x));
assert.deepEqual(lines,['1','4','9']);
assert.deepEqual(run(lowerFor('for x in range(5000) do s := s+1 end ~ {s := 0}'),undefined,{maxDepth:32,maxSteps:1000000}),{s:5000});
console.log('for prototype tests passed');
