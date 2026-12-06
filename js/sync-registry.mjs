import { readFileSync, writeFileSync } from 'node:fs';
const canonical=JSON.parse(readFileSync(new URL('../fjson/function_registry.json',import.meta.url),'utf8'));
const path=new URL('./registry.mjs',import.meta.url);
const source=readFileSync(path,'utf8');
const start=source.indexOf('const functionRegistry = ');
const end=source.indexOf(';\nfunction registryDistance',start);
if(start<0||end<0) throw new Error('registry markers missing');
const generated=source.slice(0,start)+'const functionRegistry = '+JSON.stringify(canonical,null,2)+source.slice(end);
if(process.argv.includes('--check')){
  if(generated!==source) throw new Error('Run node js/sync-registry.mjs');
}else writeFileSync(path,generated);
