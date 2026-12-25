// Loopback only. Serve the built preview with its Netlify headers and ADS-B function.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import adsb from './dist/functions/adsb.js';

const root = fileURLToPath(new URL('./dist/site/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
};
const headers = (await readFile(root + '_headers', 'utf8')).trim().split('\n').slice(1)
  .map(line => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]);

export function previewServer(handler = adsb.handler) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/.netlify/functions/adsb') {
        const response = await handler({
          headers: req.headers, queryStringParameters: Object.fromEntries(url.searchParams),
        });
        res.writeHead(response.statusCode, response.headers).end(response.body);
        return;
      }
      const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + url.pathname);
      if (!file.startsWith(root) || file.endsWith(sep + '_headers')) {
        res.writeHead(404).end();
        return;
      }
      const body = await readFile(file);
      for (const [k,v] of headers) res.setHeader(k,v);
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.end(body);
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500).end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8787);
  previewServer().listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
