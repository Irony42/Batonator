// Starts the real server on a brand-new database for an end-to-end run.
import { join } from 'node:path';

process.env.DATABASE_PATH = join(
  import.meta.dirname,
  '.tmp',
  `e2e-${process.pid}-${Date.now()}.sqlite`,
);
process.env.WEB_DIST = join(import.meta.dirname, '..', 'packages', 'web', 'dist');
process.env.HOST = '127.0.0.1';

await import('../packages/api/src/server.ts');
