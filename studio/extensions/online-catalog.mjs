// SPDX-License-Identifier: GPL-3.0-only
import {CATALOG_SHA256} from './catalog-pin.mjs';
import {LOCAL_PACKAGE_MAX_BYTES, readLocalExtensionPackage} from './local-package.mjs';

const CATALOG_MAX_BYTES=65536;
const catalogHashPattern=/^[a-f0-9]{64}$/;
async function catalogHash(bytes) {
  if(!globalThis.crypto?.subtle)throw Error('Catalog verification requires a secure context');
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
}
function parseCatalog(raw) {
  const data=JSON.parse(raw);
  if(!data||data.format!=='fjson.catalog'||data.version!==1||
    Object.keys(data).some(k=>!['format','version','entries'].includes(k))||
    !Array.isArray(data.entries)||!data.entries.length||data.entries.length>128)
    throw Error('Invalid catalog');
  const ids=new Set();
  for(const entry of data.entries){
    if(!entry||Object.keys(entry).some(k=>!['id','version','name','description','sha256','bytes'].includes(k))||
      typeof entry.id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(entry.id)||ids.has(entry.id)||
      typeof entry.version!=='string'||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(entry.version)||
      typeof entry.name!=='string'||!entry.name.length||entry.name.length>80||
      typeof entry.description!=='string'||entry.description.length>300||
      typeof entry.sha256!=='string'||!catalogHashPattern.test(entry.sha256)||
      !Number.isSafeInteger(entry.bytes)||entry.bytes<1||entry.bytes>LOCAL_PACKAGE_MAX_BYTES)
      throw Error('Invalid catalog entry');
    ids.add(entry.id);
  }
  return data;
}
export async function verifyCatalogText(raw, expected=CATALOG_SHA256) {
  if(typeof raw!=='string'||typeof expected!=='string'||!catalogHashPattern.test(expected))
    throw Error('Invalid catalog identity');
  const bytes=new TextEncoder().encode(raw);
  if(!bytes.length||bytes.length>CATALOG_MAX_BYTES||await catalogHash(bytes)!==expected)
    throw Error('Catalog integrity check failed');
  return parseCatalog(raw);
}
export async function verifyCatalogPackage(raw, origin) {
  if(!origin||origin.kind!=='internet'||typeof raw!=='string'||raw.length>LOCAL_PACKAGE_MAX_BYTES)
    throw Error('Invalid catalog package origin');
  const catalog=await verifyCatalogText(origin.catalog,origin.catalogSha256);
  const bytes=new TextEncoder().encode(raw);
  if(bytes.length>LOCAL_PACKAGE_MAX_BYTES)throw Error('Package exceeds size limit');
  const hash=await catalogHash(bytes);
  const entry=catalog.entries.find(e=>e.sha256===hash&&e.bytes===bytes.length);
  if(!entry)throw Error('Catalog package integrity check failed');
  const pkg=await readLocalExtensionPackage(bytes);
  if(pkg.manifest.id!==entry.id||pkg.manifest.version!==entry.version)throw Error('Catalog identity mismatch');
  return {pkg,entry,current:origin.catalogSha256===CATALOG_SHA256};
}
async function fetchCatalogBytes(url,maxBytes,fetchImpl) {
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetchImpl(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok||response.redirected||!response.body)throw Error('Catalog download failed');
    if(Number(response.headers.get('content-length'))>maxBytes){await response.body.cancel();throw Error('Download exceeds size limit');}
    const reader=response.body.getReader(),chunks=[];let size=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
      if(size>maxBytes){await reader.cancel();throw Error('Download exceeds size limit');}chunks.push(value);
    }}finally{reader.releaseLock();}
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    return bytes;
  }finally{clearTimeout(timer);}
}
export function createOnlineCatalogClient({baseUrl,fetchImpl=globalThis.fetch}={}) {
  const base=new URL(baseUrl);
  if(!(base.protocol==='https:'||(base.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(base.hostname)))||
    base.username||base.password||base.search||base.hash||!base.pathname.endsWith('/'))
    throw Error('Invalid catalog base URL');
  let loaded=null;
  return {
    async load(){
      const bytes=await fetchCatalogBytes(new URL('index-'+CATALOG_SHA256+'.json',base).href,CATALOG_MAX_BYTES,fetchImpl);
      const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
      const catalog=await verifyCatalogText(raw);
      loaded={raw,catalog};return catalog.entries;
    },
    async download(id){
      if(!loaded)throw Error('Load the catalog first');
      const entry=loaded.catalog.entries.find(e=>e.id===id);
      if(!entry)throw Error('Unknown catalog app');
      const bytes=await fetchCatalogBytes(new URL('packages/'+entry.sha256+'.fjpkg',base).href,entry.bytes,fetchImpl);
      if(bytes.length!==entry.bytes||await catalogHash(bytes)!==entry.sha256)throw Error('Package integrity check failed');
      const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
      const origin={kind:'internet',catalogSha256:CATALOG_SHA256,catalog:loaded.raw};
      const verified=await verifyCatalogPackage(raw,origin);
      return {raw:verified.pkg.raw,pkg:verified.pkg,origin};
    }
  };
}
