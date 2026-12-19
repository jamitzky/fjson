// SPDX-License-Identifier: GPL-3.0-only
// Local package inspection never executes source or grants capabilities.
import { validateExtensionManifest } from './manifest.mjs';

export const LOCAL_PACKAGE_MAX_BYTES = 262144;

export async function readLocalExtensionPackage(bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > LOCAL_PACKAGE_MAX_BYTES)
    throw Error('Invalid local package size');
  const raw = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  const pkg = JSON.parse(raw);
  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg) ||
      Object.keys(pkg).some(k=>!['format','version','manifest','files'].includes(k)) ||
      pkg.format !== 'fjson.extension' || pkg.version !== 1)
    throw Error('Invalid local package format');
  const manifest = validateExtensionManifest(pkg.manifest);
  // Version 1 installs self-contained, capability-free apps only.
  if (manifest.kind !== 'app' || manifest.permissions.length ||
      Object.keys(manifest.dependencies).length || !manifest.entry.endsWith('.fjapp'))
    throw Error('Only standalone apps without permissions are supported');
  if (Object.keys(manifest.files).length !== 1 || !pkg.files ||
      typeof pkg.files !== 'object' || Array.isArray(pkg.files) ||
      Object.keys(pkg.files).length !== 1 || !Object.hasOwn(pkg.files, manifest.entry))
    throw Error('Package must contain exactly the declared app entry');
  const encoded = pkg.files[manifest.entry];
  if (typeof encoded !== 'string' || encoded.length > 174764 ||
      encoded.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))
    throw Error('Invalid package entry encoding');
  const binary = atob(encoded);
  if (btoa(binary) !== encoded || binary.length > 131072) throw Error('Invalid package entry size');
  const entryBytes = Uint8Array.from(binary, c=>c.charCodeAt(0));
  if (!globalThis.crypto?.subtle) throw Error('Package verification requires a secure context');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', entryBytes));
  const hash = Array.from(digest, b=>b.toString(16).padStart(2,'0')).join('');
  if (hash !== manifest.files[manifest.entry]) throw Error('Package entry integrity check failed');
  const document = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(entryBytes));
  if (!document || typeof document !== 'object' || Array.isArray(document) ||
      Object.keys(document).some(k=>!['format','version','language','source'].includes(k)) ||
      document.format !== 'fjson.app' || document.version !== 1 ||
      !['json','nice'].includes(document.language) ||
      typeof document.source !== 'string' || !document.source.length || document.source.length > 32768)
    throw Error('Invalid packaged app document');
  return {manifest, document, raw, hash};
}
