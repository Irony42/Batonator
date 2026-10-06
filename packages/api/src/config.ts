import { resolve } from 'node:path';

export interface Config {
  port: number;
  host: string;
  databasePath: string;
  backupDir: string;
  webDist: string | undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 8787),
    host: env.HOST ?? '127.0.0.1',
    databasePath: resolve(env.DATABASE_PATH ?? 'data/batonator.sqlite'),
    backupDir: resolve(env.BACKUP_DIR ?? 'backups'),
    webDist: env.WEB_DIST ? resolve(env.WEB_DIST) : undefined,
  };
}
