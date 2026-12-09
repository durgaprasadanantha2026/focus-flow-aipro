import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'dist', 'client');
const port = 4173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

const apiMocks = {
  '/api/me': { user: { sub: 'local-test', name: 'Local Test' }, capabilities: { ai: false, database: true, auth: 'guest' } },
  '/api/auth/status': { mode: 'guest', database: true, ai: false },
  '/api/models': { items: [] },
  '/api/conversations': { items: [] },
};

createServer(async (req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (apiMocks[urlPath]) {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(apiMocks[urlPath]));
    return;
  }
  if (urlPath.startsWith('/api/')) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }
  const safe = normalize(urlPath).replace(/^([/\\])+/, '');
  let file = join(root, safe);
  if (urlPath === '/' || !extname(file)) file = join(root, 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    try {
      const body = await readFile(join(root, 'index.html'));
      res.writeHead(200, { 'content-type': types['.html'] });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  }
}).listen(port, '127.0.0.1', () => console.log(`serving http://127.0.0.1:${port}`));
