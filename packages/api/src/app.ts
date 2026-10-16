import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  availableRewinds,
  claimableMembers,
  board,
  feed,
  giveBaton,
  giveStar,
  joinMember,
  joinWithAccount,
  jokeCalendar,
  localTime,
  jokesToRate,
  jokeView,
  linkAccount,
  listMembers,
  memberIdForAccount,
  memberProfile,
  memberView,
  parseRewindKey,
  rateJoke,
  rewind,
  starFeed,
  starView,
  timeStats,
  TOP_PERIODS,
  top,
  undoBaton,
  undoStar,
  exportRows,
  utcDay,
  EVENT_TYPES,
  type Account,
  type DomainError,
  type DomainEvent,
  type EventType,
  type TopPeriod,
} from '@batonator/domain';
import type { BatonatorService } from './service.ts';
import { accountIdentity, devIdentity, type AccountReader } from './identity.ts';
import { toCsv } from './csv.ts';

/** One year of bâtons, like a GitHub contribution graph. */
const CALENDAR_WEEKS = 53;

const CSV_HEADERS = [
  'Date de la blague',
  'Bâton planté le',
  'Auteur',
  'Bâton de',
  'Blague',
  'Contexte',
  'Témoins',
  'Votes',
  'Moyenne',
  'Statut',
];

export interface AppOptions {
  service: BatonatorService;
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

const STATUS: Record<
  DomainError['code'] | 'UNAUTHENTICATED',
  400 | 401 | 403 | 404 | 409 | 422 | 429
> = {
  VALIDATION: 422,
  UNKNOWN_MEMBER: 401,
  UNAUTHENTICATED: 401,
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  QUOTA: 429,
  EXPIRED: 409,
  CONFLICT: 409,
};

const REUSED_KEY = 'Clé d’idempotence déjà utilisée pour une autre action.';

/**
 * The event a creation produced. A replayed idempotency key gives back the events of the request
 * that first used it: if that was another kind of request, the key is refused, not misread.
 */
function created<T extends EventType>(
  events: DomainEvent[],
  type: T,
): Extract<DomainEvent, { type: T }> | null {
  const event = events[0];
  return event?.type === type ? (event as Extract<DomainEvent, { type: T }>) : null;
}

const joinBody = z.object({ displayName: z.string() });
const giveBody = z.object({
  targetId: z.string().min(1),
  quote: z.string(),
  context: z.string().optional(),
  jokeDate: z.string().optional(),
  witnesses: z.array(z.string()).optional(),
});
const rateBody = z.object({ value: z.number() });
const starBody = z.object({ targetId: z.string().min(1), reason: z.string() });
const linkBody = z.object({ memberId: z.string().min(1) });

export function createApp({ service, account, onBatonGiven, onStarGiven }: AppOptions) {
  const app = new Hono();
  const api = new Hono();

  const fail = (c: Context, code: keyof typeof STATUS, message: string) =>
    c.json({ error: { code, message } }, STATUS[code]);

  const identity = account ? accountIdentity(account) : devIdentity;
  const whoAmI = (c: Context) => identity(c, service.state);

  const idempotencyKey = (c: Context) => c.req.header('idempotency-key') || undefined;

  async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T | null> {
    const raw = await c.req.json().catch(() => null);
    const parsed = schema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  }

  api.get('/health', (c) =>
    c.json({ ok: true, events: service.store.count(), members: service.state.members.size }),
  );

  api.get('/members', (c) => c.json(listMembers(service.state)));

  api.get('/members/:id', (c) => {
    const profile = memberProfile(service.state, c.req.param('id'), whoAmI(c));
    return profile ? c.json(profile) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  /** Who am I? Local mode: the picked member. Signed-in mode: the account and its member. */
  api.get('/me', (c) => {
    if (!account) {
      const memberId = whoAmI(c);
      return c.json({ mode: 'dev', member: memberId ? memberView(service.state, memberId) : null });
    }
    const me = account(c);
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    return c.json(signedIn(me));
  });

  /** "C'est moi": a signed-in newcomer claims an existing member. */
  api.post('/me/link', async (c) => {
    const me = account?.(c);
    if (!account) return fail(c, 'NOT_FOUND', 'Réservé au mode connecté.');
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    const input = await body(c, linkBody);
    if (!input) return fail(c, 'VALIDATION', 'Membre manquant.');
    const result = service.execute((state, ctx) => linkAccount(state, me, input.memberId, ctx));
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(signedIn(me));
  });

  /** A signed-in newcomer joins the team under a new name. */
  api.post('/me/join', async (c) => {
    const me = account?.(c);
    if (!account) return fail(c, 'NOT_FOUND', 'Réservé au mode connecté.');
    if (!me) return fail(c, 'UNAUTHENTICATED', 'Connexion requise.');
    const input = await body(c, joinBody);
    if (!input) return fail(c, 'VALIDATION', 'Nom manquant.');
    const result = service.execute(
      (state, ctx) => joinWithAccount(state, me, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json(signedIn(me), 201);
  });

  function signedIn(me: Account) {
    const memberId = memberIdForAccount(service.state, me.accountId);
    return {
      mode: 'account',
      email: me.email,
      member: memberId ? memberView(service.state, memberId) : null,
      claimable: memberId ? [] : claimableMembers(service.state),
    };
  }

  api.post('/members', async (c) => {
    if (account) {
      return fail(c, 'FORBIDDEN', 'Pour rejoindre l’équipe, connecte-toi et choisis ton nom.');
    }
    const input = await body(c, joinBody);
    if (!input) return fail(c, 'VALIDATION', 'Nom manquant.');
    const result = service.execute(
      (state, ctx) => joinMember(state, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    const event = created(result.value, 'MemberJoined');
    if (!event) return fail(c, 'CONFLICT', REUSED_KEY);
    return c.json({ id: event.data.memberId, displayName: event.data.displayName }, 201);
  });

  api.get('/board', (c) => c.json(board(service.state)));

  api.get('/batons', (c) => {
    const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 20) || 20));
    return c.json(feed(service.state, limit));
  });

  // Before '/batons/:id': otherwise "to-rate" would be read as an id.
  api.get('/batons/to-rate', (c) => {
    const viewerId = whoAmI(c);
    if (!viewerId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es pour noter.');
    const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 3) || 3));
    return c.json(jokesToRate(service.state, viewerId, service.now(), limit));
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
    const event = created(result.value, 'BatonGiven');
    if (!event) return fail(c, 'CONFLICT', REUSED_KEY);
    try {
      onBatonGiven?.(event.data.batonId);
    } catch (error) {
      console.error('onBatonGiven failed', error);
    }
    return c.json(jokeView(service.state, event.data.batonId, giverId, service.now()), 201);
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

  api.get('/stars', (c) => {
    const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 20) || 20));
    return c.json(starFeed(service.state, limit));
  });

  api.post('/stars', async (c) => {
    const giverId = whoAmI(c);
    if (!giverId)
      return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es avant de donner une étoile.');
    const input = await body(c, starBody);
    if (!input) return fail(c, 'VALIDATION', 'Requête invalide.');
    const result = service.execute(
      (state, ctx) => giveStar(state, giverId, input, ctx),
      idempotencyKey(c),
    );
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    const event = created(result.value, 'StarGiven');
    if (!event) return fail(c, 'CONFLICT', REUSED_KEY);
    try {
      onStarGiven?.(event.data.starId);
    } catch (error) {
      console.error('onStarGiven failed', error);
    }
    return c.json(starView(service.state, event.data.starId, giverId, service.now()), 201);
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

  api.get('/calendar', (c) => {
    const member = c.req.query('member') || null;
    const today = localTime(service.now().toISOString()).day;
    const calendar = jokeCalendar(service.state, member, today, CALENDAR_WEEKS);
    return calendar ? c.json(calendar) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  api.get('/rewinds', (c) => c.json(availableRewinds(service.state, service.now())));

  api.get('/rewinds/:key', (c) => {
    const memberId = whoAmI(c);
    if (!memberId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es pour voir ton Rewind.');
    const period = parseRewindKey(c.req.param('key'));
    if (!period) return fail(c, 'VALIDATION', 'Période inconnue.');
    return c.json(rewind(service.state, memberId, period, service.now()));
  });

  api.get('/stats', (c) => {
    const member = c.req.query('member') || null;
    const stats = timeStats(service.state, member);
    return stats ? c.json(stats) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  api.get('/top', (c) => {
    const period = (c.req.query('period') ?? 'all') as TopPeriod;
    if (!TOP_PERIODS.includes(period)) return fail(c, 'VALIDATION', 'Période inconnue.');
    return c.json(top(service.state, period, service.now()));
  });

  /** Spreadsheet of every bâton. Averages follow the viewer's visibility rule. */
  api.get('/export.csv', (c) => {
    const rows = exportRows(service.state, whoAmI(c)).map((r) => [
      r.jokeDate,
      r.givenAt,
      r.author,
      r.giver,
      r.quote,
      r.context,
      r.witnesses,
      r.votes,
      r.average === null ? null : Math.round(r.average * 100) / 100,
      r.status === 'active' ? 'actif' : 'annulé',
    ]);
    const csv = toCsv(CSV_HEADERS, rows);
    const day = utcDay(service.now());
    c.header('content-type', 'text/csv; charset=utf-8');
    c.header('content-disposition', `attachment; filename="batonator-${day}.csv"`);
    return c.body(csv);
  });

  /** Full event log as NDJSON: the portable backup format. */
  api.get('/export', (c) => {
    const lines = service.store.readAll().map((event) => JSON.stringify(event));
    c.header('content-type', 'application/x-ndjson; charset=utf-8');
    c.header('content-disposition', 'attachment; filename="batonator-events.ndjson"');
    return c.body(lines.length ? `${lines.join('\n')}\n` : '');
  });

  /**
   * One-time migration of a full log (NDJSON from /api/export or `npm run backup`) into an
   * empty board. Refused as soon as the board has any event, so it can never overwrite history.
   */
  api.post('/admin/import', async (c) => {
    const events = parseEventLines(await c.req.text());
    if (!events) return fail(c, 'VALIDATION', 'Format NDJSON invalide.');
    const result = service.importLog(events);
    if (!result.ok) return fail(c, result.error.code, result.error.message);
    return c.json({ imported: result.value });
  });

  api.notFound((c) => fail(c, 'NOT_FOUND', 'Route inconnue.'));
  api.onError((error, c) => {
    console.error(error);
    return c.json({ error: { code: 'INTERNAL', message: 'Erreur interne.' } }, 500);
  });

  app.route('/api', api);
  return app;
}

/** NDJSON lines → events, with a light check of the envelope; replay checks the rest. */
function parseEventLines(text: string): DomainEvent[] | null {
  const events: DomainEvent[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      return null;
    }
    const event = value as Partial<DomainEvent>;
    if (
      typeof event?.eventId !== 'string' ||
      typeof event.occurredAt !== 'string' ||
      typeof event.actorId !== 'string' ||
      typeof event.data !== 'object' ||
      !(EVENT_TYPES as readonly string[]).includes(String(event.type))
    ) {
      return null;
    }
    events.push(event as DomainEvent);
  }
  return events;
}
