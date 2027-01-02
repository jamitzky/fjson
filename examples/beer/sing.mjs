// Run from the repository root with node examples/beer/sing.mjs
import { readFileSync } from 'node:fs';
import { run } from './runtime.mjs';

run(readFileSync(new URL('./song.fjnice', import.meta.url), 'utf8'));
