import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1', '--directory', 'site'], {
  stdio: ['ignore', 'pipe', 'ignore'],
});

try {
  const output = createInterface({ input: server.stdout });
  const signal = AbortSignal.timeout(5000);
  const [line] = await Promise.race([
    once(output, 'line', { signal }),
    once(server, 'exit', { signal }).then(([code]) => { throw new Error(`static server exited: ${code}`); }),
  ]);
  const port = line.match(/port (\d+)/)?.[1];
  if (!port) throw new Error(`invalid server address: ${line}`);

  const cases = [
    ['/', 200, 'text/html'],
    ['/js/main.js', 200, 'text/javascript'],
    ['/css/main.css', 200, 'text/css'],
    ['/img/tree.webp', 200, 'image/webp'],
    ['/manifest.webmanifest', 200, null],
    ['/favicon.svg', 200, 'image/svg+xml'],
    ['/404.html', 200, 'text/html'],
    ['/missing-resource', 404, null],
  ];
  for (const [path, expectedStatus, expectedType] of cases) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
    if (response.status !== expectedStatus) throw new Error(`${path}: expected ${expectedStatus}, got ${response.status}`);
    if (expectedType && !response.headers.get('content-type')?.startsWith(expectedType)) {
      throw new Error(`${path}: unexpected content type ${response.headers.get('content-type')}`);
    }
  }
  console.log(`smoke ok: ${cases.length} static routes`);
} finally {
  server.kill('SIGTERM');
}
