import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL('../dist', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.startsWith('/Scatter/')) p = p.slice('/Scatter'.length) || '/';
    if (p === '/') p = '/index.html';
    const file = normalize(join(root, p));
    if (!file.startsWith(normalize(root))) throw new Error('bad path');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch { try { const d = await readFile(join(root, 'index.html')); res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(d); } catch { res.writeHead(404); res.end('not found'); } }
});
server.listen(4173, '127.0.0.1', () => console.log('Serving dist/ at http://127.0.0.1:4173/Scatter/'));
