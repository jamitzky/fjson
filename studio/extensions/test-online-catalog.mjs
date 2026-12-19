// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CATALOG_SHA256} from './catalog-pin.mjs';
import {createOnlineCatalogClient,verifyCatalogText,verifyCatalogPackage} from './online-catalog.mjs';
const root=new URL('../../web/catalog/v1/',import.meta.url);
const index=await readFile(new URL('index-'+CATALOG_SHA256+'.json',root),'utf8');
const catalog=await verifyCatalogText(index);
const entry=catalog.entries[0];
const bytes=await readFile(new URL('packages/'+entry.sha256+'.fjpkg',root));
const baseUrl='https://example.test/catalog/v1/';
function mock({badIndex=false,badPackage=false}={}){
 const calls=[];
 return {calls,fetchImpl:async(url,options)=>{
   calls.push(url);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
   if(url===baseUrl+'index-'+CATALOG_SHA256+'.json')return new Response(badIndex?index+' ':index);
   if(url===baseUrl+'packages/'+entry.sha256+'.fjpkg')return new Response(badPackage?Buffer.from('bad'):bytes);
   throw Error('Unexpected URL');
 }};
}
test('downloads only on request, verifies index and package and retains provenance',async()=>{
 const m=mock(),client=createOnlineCatalogClient({baseUrl,fetchImpl:m.fetchImpl});
 assert.equal(m.calls.length,0);
 await assert.rejects(client.download(entry.id),/Load the catalog/);
 assert.equal((await client.load())[0].id,entry.id);assert.equal(m.calls.length,1);
 const result=await client.download(entry.id);assert.equal(m.calls.length,2);
 assert.equal(result.origin.kind,'internet');assert.equal(result.pkg.manifest.id,entry.id);
 const verified=await verifyCatalogPackage(result.raw,result.origin);
 assert.equal(verified.current,true);assert.equal(verified.pkg.manifest.id,entry.id);
 await assert.rejects(client.download('../secret'),/Unknown/);
});
test('rejects altered index, package and stored provenance',async()=>{
 const a=mock({badIndex:true});await assert.rejects(createOnlineCatalogClient({baseUrl,fetchImpl:a.fetchImpl}).load(),/integrity/);
 const b=mock({badPackage:true}),client=createOnlineCatalogClient({baseUrl,fetchImpl:b.fetchImpl});
 await client.load();await assert.rejects(client.download(entry.id),/integrity/);
 await assert.rejects(verifyCatalogPackage(bytes.toString()+' ',{kind:'internet',catalogSha256:CATALOG_SHA256,catalog:index}),/integrity/);
 assert.throws(()=>createOnlineCatalogClient({baseUrl:'http://example.test/'}),/base URL/);
 assert.throws(()=>createOnlineCatalogClient({baseUrl:'https://example.test/path?x=1'}),/base URL/);
});
