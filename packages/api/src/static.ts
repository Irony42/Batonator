import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { Context } from 'hono';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** Serves the built SPA; unknown paths fall back to index.html. */
export function serveWeb(root: string) {
  const base = resolve(root);
  return async (c: Context) => {
    const requested = resolve(base, `.${decodeURIComponent(new URL(c.req.url).pathname)}`);
    const insideRoot = requested === base || requested.startsWith(base + sep);
    const file = insideRoot && extname(requested) ? requested : resolve(base, 'index.html');
    try {
      const content = await readFile(file);
      const type = TYPES[extname(file)] ?? 'application/octet-stream';
      const cache = file.includes(`${sep}assets${sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
      return c.body(content, 200, { 'content-type': type, 'cache-control': cache });
    } catch {
      return c.text('Not found', 404);
    }
  };
}
