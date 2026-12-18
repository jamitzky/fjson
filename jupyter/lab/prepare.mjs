// The builder expects a directory with a package.json for the target Lab release.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('lib/core', { recursive: true });
copyFileSync('node_modules/@jupyterlab/core-meta/core.package.json', 'lib/core/package.json');
