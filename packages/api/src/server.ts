import { randomUUID } from 'node:crypto';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { SqliteEventStore } from './eventStore.ts';
import { trustedHeaderAccount } from './identity.ts';
import { BatonatorService } from './service.ts';
import { serveWeb } from './static.ts';

const config = loadConfig();
const store = new SqliteEventStore(config.databasePath);
const service = new BatonatorService(store, { now: () => new Date() }, randomUUID);
const account = config.identityMode === 'trusted-header' ? trustedHeaderAccount : undefined;
const app = createApp({ service, avatars: store.avatars, account });
// The built web app on every non-API route (production / Docker).
if (config.webDist) app.get('*', serveWeb(config.webDist));

const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
  console.log(
    `Batonator on http://${config.host}:${info.port} — ${store.count()} events loaded from ${config.databasePath}`,
  );
  console.warn(
    account
      ? 'Trusted-header identity: test mode, loopback only.'
      : 'Local mode: no authentication. Do not expose this server outside your machine.',
  );
});

function shutdown() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
