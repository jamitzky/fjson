// Build-time extraction of the public Studio binding metadata, without executing app.mjs.
export function studioReference(source){
  const block=source.match(/^const tensorBindings=\[\r?\n([\s\S]*?)^\];/m);
  if(!block)throw Error('Studio tensorBindings table not found');
  const rows=[];
  for(const line of block[1].split(/\r?\n/)){
    const match=line.match(/^\s*\['([a-z][a-z0-9]*)',\s*(\d+),\s*'([^']*)',/);
    if(match)rows.push({name:match[1]+'@wasm',arity:Number(match[2]),desc:match[3]});
    else if(/^\s*\[['"]/.test(line))throw Error('Unsupported Studio binding declaration: '+line);
  }
  if(!rows.length||new Set(rows.map(r=>r.name)).size!==rows.length)throw Error('Missing or duplicate Studio bindings');
  const llm=/^(?:attention|causalattention|multiheadattention|causalmultiheadattention|gqa|causalgqa|kv\w*|embedding|lastargmax|weightinfo|loadweight\w*|loadcompact\w*|preparedweights|takeweights?|tiedlogits|tokenizerinfo|encode|decode|smolplan|rope|rmsnorm|silu|swiglu|splitheads|mergeheads)@wasm$/;
  return rows.map(r=>({...r,group:r.name.startsWith('gpu')?'gpu-reference':llm.test(r.name)?'llm-reference':'tensor-reference'}));
}
