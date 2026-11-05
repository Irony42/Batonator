import { z } from 'zod';
import {
  board,
  editJoke,
  feed,
  giveBaton,
  hideJoke,
  jokesToRate,
  jokeView,
  rateJoke,
  revealJoke,
  undoBaton,
} from '@batonator/domain';
import type { Routes } from './context.ts';

const giveBody = z.object({
  targetId: z.string().min(1),
  quote: z.string(),
  context: z.string().optional(),
  jokeDate: z.string().optional(),
  witnesses: z.array(z.string()).optional(),
  secret: z.boolean().optional(),
});
const rateBody = z.object({ value: z.number() });
const editBody = z.object({ quote: z.string(), context: z.string().optional() });

/** Bâtons: the board, the feed, giving, undoing, editing, rating and secret défense. */
export function batonRoutes(r: Routes, onBatonGiven?: (batonId: string) => void) {
  const { api, service, whoAmI, fail, body, idempotencyKey, limit } = r;

  api.get('/board', (c) => c.json(board(service.state)));

  api.get('/batons', (c) => c.json(feed(service.state, whoAmI(c), limit(c, 20, 100))));

  // Before '/batons/:id': otherwise "to-rate" would be read as an id.
  api.get('/batons/to-rate', (c) => {
    const viewerId = whoAmI(c);
    if (!viewerId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es pour noter.');
    return c.json(jokesToRate(service.state, viewerId, service.now(), limit(c, 3, 50)));
  });

  api.post('/batons', async (c) => {
    const giverId = whoAmI(c);
    if (!giverId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es avant de mettre un bâton.');
    const input = await body(c, giveBody);
    if (!input) return fail(c, 'VALIDATION', 'Requête invalide.');
    const result = service.execute(
      (state, ctx) => giveBaton(state, giverId, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    const given = r.created(c, result.value, 'BatonGiven');
    if ('error' in given) return given.error;
    const { batonId } = given.event.data;
    r.notify(onBatonGiven, batonId);
    return c.json(jokeView(service.state, batonId, giverId, service.now()), 201);
  });

  api.get('/batons/:id', (c) => {
    const view = jokeView(service.state, c.req.param('id'), whoAmI(c), service.now());
    return view ? c.json(view) : fail(c, 'NOT_FOUND', 'Bâton introuvable.');
  });

  api.post('/batons/:id/undo', (c) => {
    const actorId = whoAmI(c);
    if (!actorId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es.');
    const batonId = c.req.param('id');
    const result = service.execute(
      (state, ctx) => undoBaton(state, actorId, batonId, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(jokeView(service.state, batonId, actorId, service.now()));
  });

  // Secret défense (#83): the author or the giver hides the joke, or reveals it again.
  for (const [action, command] of [
    ['hide', hideJoke],
    ['reveal', revealJoke],
  ] as const) {
    api.post(`/batons/:id/${action}`, (c) => {
      const actorId = whoAmI(c);
      if (!actorId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es.');
      const batonId = c.req.param('id');
      const result = service.execute((state, ctx) => command(state, actorId, batonId, ctx));
      if (!result.ok) return fail(c, result.error.code, result.error.message);
      return c.json(jokeView(service.state, batonId, actorId, service.now()));
    });
  }

  // The author or the giver fixes the joke's text or context, within a day.
  api.put('/batons/:id/joke', async (c) => {
    const actorId = whoAmI(c);
    if (!actorId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es.');
    const input = await body(c, editBody);
    if (!input) return fail(c, 'VALIDATION', 'Requête invalide.');
    const batonId = c.req.param('id');
    // One key per opened form: a late retry never overwrites a newer edit by the other party.
    const result = service.execute(
      (state, ctx) => editJoke(state, actorId, batonId, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(jokeView(service.state, batonId, actorId, service.now()));
  });

  api.put('/batons/:id/rating', async (c) => {
    const raterId = whoAmI(c);
    if (!raterId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es pour noter.');
    const input = await body(c, rateBody);
    if (!input) return fail(c, 'VALIDATION', 'La note va de 1 à 5.');
    const batonId = c.req.param('id');
    const result = service.execute((state, ctx) =>
      rateJoke(state, raterId, batonId, input.value, ctx),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(jokeView(service.state, batonId, raterId, service.now()));
  });
}
