import { access, readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const roots = ['site/js', 'deploy'];
const files = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.isFile() && path.endsWith('.js')) files.push(path);
  }
}

for (const root of roots) await walk(root);
for (const file of files.sort()) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || `Syntax check failed: ${file}\n`);
    process.exit(result.status || 1);
  }
}

const index = await readFile('site/index.html', 'utf8');
const manifest = JSON.parse(await readFile('site/manifest.webmanifest', 'utf8'));
const required = new Set([
  'site/index.html',
  'site/404.html',
  'site/manifest.webmanifest',
  'site/_headers',
  'site/css/main.css',
  'site/js/boot-theme.js',
  'site/img/tree.webp',
  'site/img/walker-walk.webp',
  'site/img/walker-look.webp',
  ...Array.from(index.matchAll(/(?:href|src)="(\/[^"?#]+)"/g), ([, url]) => `site${url}`),
  ...manifest.icons.map(({ src }) => `site${src}`),
  ...['violet', 'pink', 'white'].flatMap(color =>
    [1, 2, 3].map(n => `site/img/raceme-${color}-${n}.webp`)),
]);
for (const file of required) await access(file);
if (index.includes("'unsafe-inline'")) throw new Error('index.html still contains inline CSP-sensitive code');
const headers = await readFile('site/_headers', 'utf8');
if (!headers.includes("script-src 'self'; style-src 'self';")) throw new Error('CSP is not self-only');
console.log(`check ok: ${files.length} JavaScript files and ${required.size} required assets`);
