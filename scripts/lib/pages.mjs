/** Serves folders the way GitHub Pages does: under a sub-path, plain files, kept by browsers for ten minutes. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

/** `pages.folder` may be changed at any time, which is a deployment; `pages.down` is a lost connection. */
export async function servePages(folder, path = '/gun_and_run/') {
  const pages = { folder, down: false, asked: [] };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    pages.asked.push(pathname);
    if (pages.down) return void request.socket.destroy();
    const file = join(pages.folder, pathname.slice(path.length) || 'index.html');
    if (!pathname.startsWith(path) || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404, { 'Content-Type': 'text/html' }).end('<h1>404</h1>');
    const body = readFileSync(file);
    const headers = { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: `"${createHash('md5').update(body).digest('hex')}"` };
    if (request.headers['if-none-match'] === headers.ETag) return void response.writeHead(304, headers).end();
    response.writeHead(200, headers).end(body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return Object.assign(pages, {
    url: `http://127.0.0.1:${server.address().port}${path}`,
    close: () => {
      server.closeAllConnections();
      return new Promise((done) => server.close(done));
    },
  });
}
