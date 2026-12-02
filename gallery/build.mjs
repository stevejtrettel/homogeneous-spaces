// node gallery/build.mjs <slug> [--dev]  → gallery/dist/<slug>/{index.html, main.js}
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , slug, flag] = process.argv;
if (!slug) { console.error('usage: node gallery/build.mjs <slug> [--dev]'); process.exit(1); }
const args = flag === '--dev' ? ['vite', '--config', path.join(here, 'vite.config.ts')]
  : ['vite', 'build', '--config', path.join(here, 'vite.config.ts')];
const child = spawn('npx', args, { stdio: 'inherit', cwd: path.resolve(here, '..'), env: { ...process.env, GALLERY_DEMO: slug } });
child.on('exit', (code) => process.exit(code ?? 0));
