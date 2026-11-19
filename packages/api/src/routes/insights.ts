import {
  availableRewinds,
  jokeCalendar,
  localTime,
  parseRewindKey,
  rewind,
  timeStats,
  TOP_KINDS,
  TOP_PERIODS,
  top,
  type TopKind,
  type TopPeriod,
} from '@batonator/domain';
import type { Routes } from './context.ts';

/** One year of bâtons, like a GitHub contribution graph. */
const CALENDAR_WEEKS = 53;

/** Read-only views computed from the log: calendar, Rewind, stats, the two Top 10s. */
export function insightRoutes({ api, service, whoAmI, fail }: Routes) {
  api.get('/calendar', (c) => {
    const member = c.req.query('member') || null;
    const today = localTime(service.now().toISOString()).day;
    const calendar = jokeCalendar(service.state, member, today, CALENDAR_WEEKS);
    return calendar ? c.json(calendar) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  api.get('/rewinds', (c) => c.json(availableRewinds(service.state, service.now())));

  // Yours, or a colleague's through the link they shared (?member=). Anyone signed in may open
  // it, but a colleague's exact average rating stays theirs (the archetype only hints at it).
  api.get('/rewinds/:key', (c) => {
    const viewerId = whoAmI(c);
    if (!viewerId) return fail(c, 'UNAUTHENTICATED', 'Choisis qui tu es pour voir ton Rewind.');
    const period = parseRewindKey(c.req.param('key'));
    if (!period) return fail(c, 'VALIDATION', 'Période inconnue.');
    const memberId = c.req.query('member') || viewerId;
    const found = rewind(service.state, memberId, period, service.now());
    if (!found) return fail(c, 'NOT_FOUND', 'Membre introuvable.');
    return c.json(memberId === viewerId ? found : { ...found, averageGiven: null });
  });

  api.get('/stats', (c) => {
    const member = c.req.query('member') || null;
    const stats = timeStats(service.state, member);
    return stats ? c.json(stats) : fail(c, 'NOT_FOUND', 'Membre introuvable.');
  });

  api.get('/top', (c) => {
    const period = (c.req.query('period') ?? 'all') as TopPeriod;
    if (!TOP_PERIODS.includes(period)) return fail(c, 'VALIDATION', 'Période inconnue.');
    const kind = (c.req.query('kind') ?? 'worst') as TopKind;
    if (!TOP_KINDS.includes(kind)) return fail(c, 'VALIDATION', 'Classement inconnu.');
    return c.json(top(service.state, period, service.now(), kind));
  });
}
