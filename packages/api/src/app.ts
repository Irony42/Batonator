import { Hono } from 'hono';
import type { BatonatorService } from './service.ts';
import type { AvatarStore } from './avatarStore.ts';
import type { AccountReader } from './identity.ts';
import { achievementRoutes } from './routes/achievements.ts';
import { avatarRoutes } from './routes/avatars.ts';
import { batonRoutes } from './routes/batons.ts';
import { routes } from './routes/context.ts';
import { exportRoutes } from './routes/exports.ts';
import { insightRoutes } from './routes/insights.ts';
import { memberRoutes } from './routes/members.ts';
import { starRoutes } from './routes/stars.ts';

export interface AppOptions {
  service: BatonatorService;
  /** Profile photos (#72), stored next to the event log. */
  avatars: AvatarStore;
  /**
   * Signed-in mode: who the user is comes from this reader (behind Cloudflare Access).
   * Without it, the app runs in local mode: no authentication, picker identity.
   */
  account?: AccountReader;
  /**
   * Called after a bâton is given (e.g. to tell the team on Teams). It must not throw or block:
   * the bâton is already saved, a notification problem never fails the request.
   */
  onBatonGiven?: (batonId: string) => void;
  /** Same as onBatonGiven, for a star (#56). */
  onStarGiven?: (starId: string) => void;
}

/** All routes under /api, one group per file in routes/. */
export function createApp({ service, avatars, account, onBatonGiven, onStarGiven }: AppOptions) {
  const app = new Hono();
  const api = new Hono();
  const r = routes(api, service, account);

  api.get('/health', (c) =>
    c.json({ ok: true, events: service.store.count(), members: service.state.members.size }),
  );
  memberRoutes(r);
  avatarRoutes(r, avatars);
  batonRoutes(r, onBatonGiven);
  starRoutes(r, onStarGiven);
  insightRoutes(r);
  achievementRoutes(r);
  exportRoutes(r);

  api.notFound((c) => r.fail(c, 'NOT_FOUND', 'Route inconnue.'));
  api.onError((error, c) => {
    console.error(error);
    return c.json({ error: { code: 'INTERNAL', message: 'Erreur interne.' } }, 500);
  });

  app.route('/api', api);
  return app;
}
