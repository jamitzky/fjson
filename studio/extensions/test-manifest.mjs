import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExtensionManifest } from './manifest.mjs';

const manifest = () => ({
  schemaVersion: 1, id: 'hpl', kind: 'app', version: '1.0.0', core: '0.3',
  entry: 'app/main.fjson', files: { 'app/main.fjson': 'a'.repeat(64) },
  dependencies: {}, permissions: []
});

test('accepts a local manifest without granting permissions', () => {
  const m = manifest();
  assert.equal(validateExtensionManifest(m), m);
});
test('rejects invalid paths and URLs', () => {
  for (const entry of ['../x', '/x', 'a/../x', 'a\\x', 'https://x', '%2e%2e/x', 'a//x']) {
    assert.throws(() => validateExtensionManifest({ ...manifest(), entry }), /entry path/);
  }
});
test('rejects invalid hashes and missing entry', () => {
  assert.throws(() => validateExtensionManifest({ ...manifest(), files: { 'app/main.fjson': 'bad' } }), /SHA-256/);
  assert.throws(() => validateExtensionManifest({ ...manifest(), entry: 'other.fjson' }), /missing from files/);
});
test('rejects unsupported versions, unknown fields and malformed dependencies', () => {
  for (const changes of [{ core: '0.4' }, { schemaVersion: 2 }, { version: 'latest' },
    { extra: true }, { dependencies: { hpl: '1.0.0' } }, { dependencies: { other: '*' } }]) {
    assert.throws(() => validateExtensionManifest({ ...manifest(), ...changes }), TypeError);
  }
});
test('rejects unknown and duplicate permissions', () => {
  for (const permissions of [['all'], ['network', 'network'], null]) {
    assert.throws(() => validateExtensionManifest({ ...manifest(), permissions }), /permissions/);
  }
});
