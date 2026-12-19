// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readLocalExtensionPackage, LOCAL_PACKAGE_MAX_BYTES} from './local-package.mjs';
const encode = value=>new TextEncoder().encode(JSON.stringify(value));
function fixture() {
  const entry=Buffer.from(JSON.stringify({format:'fjson.app',version:1,language:'nice',source:'1+2'}));
  const hash=createHash('sha256').update(entry).digest('hex');
  return {format:'fjson.extension',version:1,manifest:{schemaVersion:1,id:'counter',kind:'app',
    version:'1.0.0',core:'0.3',entry:'counter.fjapp',files:{'counter.fjapp':hash},
    dependencies:{},permissions:[]},files:{'counter.fjapp':entry.toString('base64')}};
}
test('checks and returns the local document without evaluating it', async()=>{
  const pkg=fixture(), result=await readLocalExtensionPackage(encode(pkg));
  assert.equal(result.manifest.id,'counter');
  assert.equal(result.document.source,'1+2');
  assert.equal(JSON.parse(result.raw).format,'fjson.extension');
});
test('rejects altered bytes, invalid encodings and extra files', async()=>{
  for(const change of [
    p=>{p.manifest.files['counter.fjapp']='0'.repeat(64);},
    p=>{p.files['counter.fjapp']='!!!!';},
    p=>{p.files.extra='YQ==';},
    p=>{p.manifest.entry='../counter.fjapp';},
    p=>{p.files['counter.fjapp']='e30=';p.manifest.files['counter.fjapp']=createHash('sha256').update('{}').digest('hex');}
  ]) {
    const p=fixture();change(p);await assert.rejects(readLocalExtensionPackage(encode(p)));
  }
});
test('rejects unsupported kinds, permissions, dependencies and oversized input', async()=>{
  for(const change of [
    p=>{p.manifest.kind='library';},
    p=>{p.manifest.permissions=['network'];},
    p=>{p.manifest.dependencies={other:'1.0.0'};},
    p=>{p.manifest.core='0.4';},
    p=>{p.version=2;}
  ]) {
    const p=fixture();change(p);await assert.rejects(readLocalExtensionPackage(encode(p)));
  }
  await assert.rejects(readLocalExtensionPackage(new Uint8Array(LOCAL_PACKAGE_MAX_BYTES+1)));
  await assert.rejects(readLocalExtensionPackage(new Uint8Array([0xff])));
});

import {readFile} from 'node:fs/promises';
test('the checked-in example is a valid local package', async()=>{
  const pkg=await readLocalExtensionPackage(await readFile(new URL('../../examples/packages/counter.fjpkg',import.meta.url)));
  const source=await readFile(new URL('../../examples/packages/counter.fjapp',import.meta.url),'utf8');
  assert.equal(pkg.manifest.id,'counter');
  assert.deepEqual(pkg.document,JSON.parse(source));
});
