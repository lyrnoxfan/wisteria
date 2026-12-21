import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = 18765;
const server = spawn('python3', ['-m', 'http.server', String(port), '--directory', 'site'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  let ready = false;
  for (let i = 0; i < 20; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`);
      if (response.status === 200) { ready = true; break; }
    } catch {}
    await delay(100);
  }
  if (!ready) throw new Error('static server did not become ready');

  const cases = [
    ['/', 200, 'text/html'],
    ['/js/main.js', 200, 'text/javascript'],
    ['/css/main.css', 200, 'text/css'],
    ['/img/tree.webp', 200, 'image/webp'],
    ['/missing-resource', 404, null],
  ];
  for (const [path, expectedStatus, expectedType] of cases) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    if (response.status !== expectedStatus) throw new Error(`${path}: expected ${expectedStatus}, got ${response.status}`);
    if (expectedType && !response.headers.get('content-type')?.startsWith(expectedType)) {
      throw new Error(`${path}: unexpected content type ${response.headers.get('content-type')}`);
    }
  }
  console.log(`smoke ok: ${cases.length} static routes`);
} finally {
  server.kill('SIGTERM');
}
