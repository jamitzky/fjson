// SPDX-License-Identifier: GPL-3.0-only
// Build a self-contained local app package. Existing output is never overwritten.
import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readLocalExtensionPackage} from '../studio/extensions/local-package.mjs';
const [input,id,version,output]=process.argv.slice(2);
if(!input||!id||!version||!output) {
  console.error('Usage: node scripts/make-fjpackage.mjs input.fjapp id x.y.z output.fjpkg');
  process.exit(1);
}
const bytes=await readFile(input),entry=id+'.fjapp';
const hash=createHash('sha256').update(bytes).digest('hex');
const pkg={format:'fjson.extension',version:1,manifest:{schemaVersion:1,id,kind:'app',version,
  core:'0.3',entry,files:{[entry]:hash},dependencies:{},permissions:[]},
  files:{[entry]:bytes.toString('base64')}};
const encoded=Buffer.from(JSON.stringify(pkg,null,2)+'\n');
await readLocalExtensionPackage(encoded);
await writeFile(output,encoded,{flag:'wx'});
console.log('Created '+output);
