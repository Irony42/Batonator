import { resolve } from 'node:path';

export interface Config {
  port: number;
  host: string;
  databasePath: string;
  backupDir: string;
  webDist: string | undefined;
  /**
   * dev: no authentication, picker identity (default).
   * trusted-header: identity read from the x-batonator-account header. Only for tests and only
   * on a loopback address: exposed, anyone could forge the header.
   */
  identityMode: 'dev' | 'trusted-header';
}

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const host = env.HOST ?? '127.0.0.1';
  const identityMode = env.IDENTITY_MODE ?? 'dev';
  if (identityMode !== 'dev' && identityMode !== 'trusted-header') {
    throw new Error(`Unknown IDENTITY_MODE: ${identityMode}`);
  }
  if (identityMode === 'trusted-header' && !LOOPBACK.has(host)) {
    throw new Error('IDENTITY_MODE=trusted-header is only allowed on a loopback HOST.');
  }
  return {
    port: Number(env.PORT ?? 8787),
    host,
    databasePath: resolve(env.DATABASE_PATH ?? 'data/batonator.sqlite'),
    backupDir: resolve(env.BACKUP_DIR ?? 'backups'),
    webDist: env.WEB_DIST ? resolve(env.WEB_DIST) : undefined,
    identityMode,
  };
}
