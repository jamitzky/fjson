// Validation only. A valid manifest does not authorize loading or execution.
const kinds = new Set(['app', 'library', 'runtime']);
const effects = new Set(['read', 'write', 'exec', 'network']);
const idPattern = /^[a-z][a-z0-9-]{0,47}$/;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const hashPattern = /^[a-f0-9]{64}$/;
const record = value => value !== null && typeof value === 'object' &&
  !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const safePath = path => typeof path === 'string' && path.length <= 240 &&
  path.split('/').every(part => /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(part) &&
    part !== '.' && part !== '..' && !part.endsWith('.'));

export function validateExtensionManifest(value) {
  const fail = message => { throw new TypeError('Invalid extension manifest: ' + message); };
  if (!record(value)) fail('expected object');
  const keys = new Set(['schemaVersion', 'id', 'kind', 'version', 'core', 'entry',
    'files', 'dependencies', 'permissions']);
  for (const key of Object.keys(value)) if (!keys.has(key)) fail('unknown field ' + key);
  for (const key of keys) if (!Object.hasOwn(value, key)) fail('missing field ' + key);
  if (value.schemaVersion !== 1) fail('unsupported schemaVersion');
  if (typeof value.id !== 'string' || !idPattern.test(value.id)) fail('invalid id');
  if (!kinds.has(value.kind)) fail('invalid kind');
  if (typeof value.version !== 'string' || !versionPattern.test(value.version)) fail('invalid version');
  if (value.core !== '0.3') fail('unsupported core');
  if (!safePath(value.entry)) fail('invalid entry path');
  if (!record(value.files) || !Object.keys(value.files).length) fail('files must be a nonempty object');
  for (const [path, hash] of Object.entries(value.files)) {
    if (!safePath(path) || typeof hash !== 'string' || !hashPattern.test(hash)) fail('invalid file or SHA-256');
  }
  if (!Object.hasOwn(value.files, value.entry)) fail('entry missing from files');
  if (!record(value.dependencies)) fail('invalid dependencies');
  for (const [id, version] of Object.entries(value.dependencies)) {
    if (!idPattern.test(id) || id === value.id || typeof version !== 'string' ||
      !versionPattern.test(version)) fail('invalid dependency');
  }
  if (!Array.isArray(value.permissions) || value.permissions.some(p => !effects.has(p)) ||
    new Set(value.permissions).size !== value.permissions.length) fail('invalid permissions');
  return value;
}
