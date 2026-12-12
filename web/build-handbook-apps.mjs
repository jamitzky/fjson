import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const parts = JSON.parse(readFileSync(resolve(root, 'handbook/contents.json'), 'utf8')).parts;
const apps = parts.map(part => {
  const partNo = String(part.part).padStart(2, '0');
  const source = readFileSync(resolve(root, `handbook/examples/apps/${partNo}.fjnice`), 'utf8');
  const name = source.match(/"name":("(?:[^"\\]|\\.)*")/)?.[1];
  const summary = source.match(/"type":"text","text":("(?:[^"\\]|\\.)*")/)?.[1];
  if(!name || !summary) throw new Error('App needs a name and a short description in part '+part.part);
  return {part:part.part, title:part.title, id:`handbook-part-${partNo}`,
    name:JSON.parse(name), summary:JSON.parse(summary), anchor:`#part-${part.part}`, source};
});
// Escape HTML-sensitive characters because the same module is inlined in the standalone file.
const content = '// Generated from handbook/examples/apps/*.fjnice by web/build-handbook-apps.mjs\n' +
  'export const handbookApps = [\n' + apps.map(app=>'  '+JSON.stringify(app).replaceAll('<','\\u003c')).join(',\n') + '\n];\n';
const target = resolve(root, 'web/handbook-apps.mjs');
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== content) throw new Error('Handbook app catalog is out of date');
} else {
  writeFileSync(target, content);
  console.log(`Generated ${apps.length} handbook apps`);
}
