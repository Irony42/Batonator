import { z } from 'zod';
import { giveStar, starFeed, starView, undoStar } from '@batonator/domain';
import type { Routes } from './context.ts';

const starBody = z.object({ targetId: z.string().min(1), reason: z.string() });

/** Stars, for blunders (#56): the latest ones, giving and undoing. */
export function starRoutes(r: Routes, onStarGiven?: (starId: string) => void) {
  const { api, service, whoAmI, fail, body, idempotencyKey, limit } = r;

  api.get('/stars', (c) => c.json(starFeed(service.state, limit(c, 20, 100))));

  api.post('/stars', async (c) => {
    const giverId = whoAmI(c);
    if (!giverId) {
      return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es avant de donner une étoile.');
    }
    const input = await body(c, starBody);
    if (!input) return fail(c, 'VALIDATION', 'Requête invalide.');
    const result = service.execute(
      (state, ctx) => giveStar(state, giverId, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    const given = r.created(c, result.value, 'StarGiven');
    if ('error' in given) return given.error;
    const { starId } = given.event.data;
    r.notify(onStarGiven, starId);
    return c.json(starView(service.state, starId, giverId, service.now()), 201);
  });

  api.post('/stars/:id/undo', (c) => {
    const actorId = whoAmI(c);
    if (!actorId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es.');
    const starId = c.req.param('id');
    const result = service.execute(
      (state, ctx) => undoStar(state, actorId, starId, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(starView(service.state, starId, actorId, service.now()));
  });
}
