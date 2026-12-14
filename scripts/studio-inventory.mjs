// SPDX-License-Identifier: GPL-3.0-only
// Read-only, deterministic baseline inventory for Studio refactoring M1.
// Run from any working directory: node scripts/studio-inventory.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const roots = ['web', 'studio', 'js', 'compiler', 'dialects'];
const extensions = new Set(['.mjs', '.js', '.html', '.css']);
const slash = path => path.replaceAll('\\', '/');
const files = [];
function visit(path) {
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = resolve(path, entry.name);
    if (entry.isDirectory()) visit(full);
    else if (entry.isFile() && extensions.has(extname(entry.name))) {
      const buf = readFileSync(full);
      const source = buf.toString('utf8');
      const name = slash(relative(root, full));
      files.push({ name, bytes: buf.length, lines: source.split(/\r?\n/).length, source });
    }
  }
}
for (const name of roots) visit(resolve(root, name));
files.sort((a, b) => a.name.localeCompare(b.name, 'en'));
const nameSet = new Set(files.map(x => x.name));
const edges = [];
const missing = [];\nconst external = [];
for (const file of files) {
  if (!/\.[cm]?js$/.test(file.name)) continue;
  // Static ESM imports/exports only. Dynamic imports and URL/worker references
  // are intentionally not treated as edges. This is a conservative inventory.
  const refs = /\b(?:import|export)\s+(?:[^;'"]*?\s+from\s*)?['"]([^'"]+)['"]/g;
  for (const match of file.source.matchAll(refs)) {
    const spec = match[1];
    if (!spec.startsWith('.')) continue;
    const to = slash(relative(root, resolve(root, dirname(file.name), spec)));
    // Only selected roots are inventoried. A valid import into e.g. benchmarks/\n    // is an external edge, not a missing module.\n    if (nameSet.has(to)) edges.push({ from: file.name, to });\n    else if (existsSync(resolve(root, to))) external.push({ from: file.name, to });\n    else missing.push({ from: file.name, to });
  }
}
const summary = files.map(({name, bytes, lines}) => ({name, bytes, lines}));
const totals = { files: files.length, bytes: files.reduce((s,f)=>s+f.bytes,0), lines: files.reduce((s,f)=>s+f.lines,0) };
const report = { schema: 1, external, caveats: ['Static import graph only; dynamic imports, workers, embedded and generated code may not appear.', 'LOC counts include empty lines and comments.', 'No runtime tests or browser verification performed.'], totals, files: summary, edges, missing };
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else {
  console.log('Studio source inventory (read-only)');
  console.log('Files: %d; bytes: %d; lines: %d; static edges: %d; external edges: %d; unresolved relative imports: %d', totals.files, totals.bytes, totals.lines, edges.length, external.length, missing.length);
  for (const file of summary.filter(x=>['web/app.mjs','web/app-worker.mjs','web/fjson-studio.html','studio/fjnice.mjs','studio/fjscript.mjs','studio/help.mjs'].includes(x.name))) console.log(file.name.padEnd(27),String(file.bytes).padStart(9),'bytes',String(file.lines).padStart(6),'lines');
  if (missing.length) {
    console.error('Unresolved static relative imports:', JSON.stringify(missing));
    process.exitCode = 1;
  }
}
