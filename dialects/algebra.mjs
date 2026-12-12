// Safe, read-only algebra contracts; no expression rewriting.
export function validateAlgebraRegistry(registry,profiles){
 if(registry?.version!==1||registry?.policy!=='documentation-only'||!registry.dialects||typeof registry.dialects!=='object')throw Error('Invalid algebra registry header');
 const a=Object.keys(registry.dialects).sort(),b=Object.keys(profiles).sort();
 if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Dialect/algebra profile mismatch');
 for(const [id,p] of Object.entries(profiles)){
  const r=registry.dialects[id].operators;
  if(JSON.stringify(Object.keys(r).sort())!==JSON.stringify(Object.keys(p.operators).sort()))throw Error('Operator coverage mismatch: '+id);
  for(const [symbol,entry] of Object.entries(r)){
   const [name,precedence]=p.operators[symbol];
   if(entry.function!==name||entry.precedence!==precedence||typeof entry.signature!=='string'||!Array.isArray(entry.laws)||entry.laws.some(x=>typeof x!=='string')||typeof entry.constraints!=='string')throw Error('Invalid algebra contract: '+id+' '+symbol);
  }
 }
 return registry;
}
export function algebraFor(registry,id,symbol){return registry.dialects[id]?.operators[symbol]??null;}
