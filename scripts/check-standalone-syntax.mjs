// SPDX-License-Identifier: GPL-3.0-only
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
const html=await readFile(new URL('../web/fjson-studio.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)];
if(scripts.length!==1)throw Error('Expected one standalone script');
new Script(scripts[0][1],{filename:'fjson-studio.html'});
console.log('Standalone script syntax verified');
