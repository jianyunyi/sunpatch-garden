import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), 'game');
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
]);

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end('Method not allowed');
    return;
  }
  try {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost:8080').pathname);
    } catch {
      response.writeHead(400);
      response.end('Invalid URL');
      return;
    }
    let path = resolve(gameDir, '.' + pathname);
    if (path !== gameDir && !path.startsWith(gameDir + sep)) {
      response.writeHead(403);
      response.end('Outside the garden');
      return;
    }
    if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
    path = await realpath(path);
    if (!path.startsWith(gameDir + sep)) {
      response.writeHead(403);
      response.end('Outside the garden');
      return;
    }
    const bytes = await readFile(path);
    response.writeHead(200, {
      'Content-Type': mime.get(extname(path).toLowerCase()) || 'application/octet-stream',
      'Content-Length': bytes.length,
    });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
    response.writeHead(code === 'ENOENT' || code === 'ENOTDIR' ? 404 : 500);
    response.end(code === 'ENOENT' || code === 'ENOTDIR' ? 'Nothing planted here' : 'Garden server error');
  }
});

server.on('error', (error) => {
  console.error(`Sunpatch Garden server: ${error.message}`);
  process.exitCode = 1;
});
server.listen(8080, '127.0.0.1', () => {
  console.log('Sunpatch Garden is growing at http://localhost:8080');
  console.log('Press Ctrl+C to stop.');
});
