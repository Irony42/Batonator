import { z } from 'zod';
import { changeShowcase, memberAchievements, teamAchievements } from '@batonator/domain';
import type { Routes } from './context.ts';

const showcaseBody = z.object({
  pinned: z.array(z.string()).max(10),
  title: z.string().nullable(),
});

/** Badges, computed from the log, and the showcase each member chooses for their page. */
export function achievementRoutes({ api, service, whoAmI, fail, body, idempotencyKey }: Routes) {
  api.get('/achievements', (c) => c.json(teamAchievements(service.state, service.now())));

  api.get('/members/:id/achievements', (c) => {
    const found = memberAchievements(service.state, c.req.param('id'), service.now());
    return found ? c.json(found) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  /** One's own showcase only: who is asking comes from the identity, never from the body. */
  api.put('/me/showcase', async (c) => {
    const me = whoAmI(c);
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Choisis d’abord qui tu es.');
    const input = await body(c, showcaseBody);
    if (!input) return fail(c, 'VALIDATION', 'Vitrine invalide.');
    const result = service.execute(
      (state, ctx) => changeShowcase(state, me, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(memberAchievements(service.state, me, service.now()));
  });
}
