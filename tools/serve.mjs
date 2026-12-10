// Tiny static server for testing on a phone over Wi-Fi: npm start
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'www');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer(async (req, res) => {
  const path = normalize(join(root, req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0]));
  if (!path.startsWith(root + sep)) return res.writeHead(403).end();
  try { const body = await readFile(path); res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404).end('Not found'); }
}).listen(8080, () => console.log('Open http://localhost:8080 (or http://<your-PC-IP>:8080 on your phone)'));
