import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  board,
  replay,
  RULES,
  type BoardRow,
  type DomainEvent,
  type JokeCalendar,
  type JokeView,
  type MemberAchievements,
  type TeamAchievementRow,
  type Rewind,
  type RewindPeriodInfo,
  type MemberProfile,
  type StarView,
  type TimeStats,
  type TopEntry,
} from '@batonator/domain';
import { createApp } from './app.ts';
import { SqliteEventStore } from './eventStore.ts';
import { MEMBER_HEADER } from './identity.ts';
import { BatonatorService } from './service.ts';

let dir: string;
let dbPath: string;
let now: number;
let stores: SqliteEventStore[];

function boot(
  options: {
    onBatonGiven?: (batonId: string) => void;
    onStarGiven?: (starId: string) => void;
  } = {},
) {
  const store = new SqliteEventStore(dbPath);
  stores.push(store);
  const service = new BatonatorService(store, { now: () => new Date(now) }, randomUUID);
  const app = createApp({ service, avatars: store.avatars, ...options });
  const call = async (
    method: string,
    path: string,
    opts: { as?: string; body?: unknown; key?: string } = {},
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (opts.as) headers[MEMBER_HEADER] = opts.as;
    if (opts.key) headers['idempotency-key'] = opts.key;
    const res = await app.request(`/api${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const text = await res.text();
    return {
      status: res.status,
      json:
        text && res.headers.get('content-type')?.startsWith('application/json')
          ? JSON.parse(text)
          : text,
    };
  };
  const join = async (displayName: string) =>
    (await call('POST', '/members', { body: { displayName } })).json.id as string;
  return { store, service, call, join };
}

beforeEach(() => {
  dir = mkdtempSync(pathJoin(tmpdir(), 'batonator-'));
  dbPath = pathJoin(dir, 'test.sqlite');
  now = Date.parse('2026-10-06T09:00:00.000Z');
  stores = [];
});

afterEach(() => {
  for (const store of stores) store.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('API', () => {
  it('runs the main flow: join, give, rate, board, top', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const voters = await Promise.all(['Camille', 'Noé', 'Lou', 'Jo'].map(join));

    const given = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'Je peux vous joindre ?', context: 'Revue SQL' },
    });
    expect(given.status).toBe(201);
    const baton = given.json as JokeView;
    expect(baton).toMatchObject({
      quote: 'Je peux vous joindre ?',
      giver: { displayName: 'Alex' },
    });
    expect(baton.undoMsLeft).toBe(RULES.undoWindowMs);

    for (const [i, voter] of voters.entries()) {
      const rated = await call('PUT', `/batons/${baton.id}/rating`, {
        as: voter,
        body: { score: 2 + i },
      });
      expect(rated.status).toBe(200);
      expect((rated.json as JokeView).myRating).toBe(2 + i);
    }

    const rows = (await call('GET', '/board')).json as BoardRow[];
    expect(rows[0]).toMatchObject({ member: { displayName: 'Sam' }, received: 1 });

    const topAll = (await call('GET', '/top?period=all')).json as TopEntry[];
    expect(topAll).toHaveLength(1);
    expect(topAll[0]).toMatchObject({ votes: 4, average: 3.5 });
    expect((await call('GET', '/top?period=decade')).status).toBe(422);
    // Two Top 10s since docs/adr/0009: worst by default, best on demand.
    expect((await call('GET', '/top?period=all&kind=worst')).json).toEqual(topAll);
    expect((await call('GET', '/top?period=all&kind=best')).json).toEqual(topAll);
    expect((await call('GET', '/top?period=all&kind=funniest')).status).toBe(422);
  });

  it('refuses a vote on the old scale from a page loaded before the switch', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const lou = await join('Lou');
    const { id } = (
      await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'abc' } })
    ).json as JokeView;
    const stale = await call('PUT', `/batons/${id}/rating`, { as: lou, body: { value: 5 } });
    expect(stale.status).toBe(422);
    expect(JSON.stringify(stale.json)).toMatch(/recharge la page/);
    const view = (await call('GET', `/batons/${id}`, { as: lou })).json as JokeView;
    expect(view.myRating).toBeNull();
  });

  it('lists the jokes waiting for my vote, and only for a known member', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const lou = await join('Lou');
    const given = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'à noter' },
    });
    const id = (given.json as JokeView).id;

    const waiting = await call('GET', '/batons/to-rate', { as: lou });
    expect(waiting.status).toBe(200);
    expect((waiting.json as JokeView[]).map((j) => j.id)).toEqual([id]);
    expect((await call('GET', '/batons/to-rate', { as: sam })).json as unknown[]).toEqual([]);

    await call('PUT', `/batons/${id}/rating`, { as: lou, body: { score: 4 } });
    expect((await call('GET', '/batons/to-rate', { as: lou })).json as unknown[]).toEqual([]);
    expect((await call('GET', '/batons/to-rate')).status).toBe(401);
  });

  it('lists more jokes to rate on demand, within a cap', async () => {
    const { call, join } = boot();
    const lou = await join('Lou');
    const givers = await Promise.all(['A', 'B', 'C', 'D', 'E'].map(join));
    for (const [i, giver] of givers.entries()) {
      const target = givers[(i + 1) % givers.length]!;
      await call('POST', '/batons', {
        as: giver,
        body: { targetId: target, quote: `blague ${i}` },
      });
    }
    expect(((await call('GET', '/batons/to-rate', { as: lou })).json as unknown[]).length).toBe(3);
    const more = (await call('GET', '/batons/to-rate?limit=20', { as: lou })).json as unknown[];
    expect(more.length).toBe(5);
    expect((await call('GET', '/batons/to-rate?limit=9999', { as: lou })).status).toBe(200);
  });

  it('keeps every bâton across a restart (persistence)', async () => {
    const first = boot();
    const alex = await first.join('Alex');
    const sam = await first.join('Sam');
    await first.call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'avant redémarrage' },
    });
    first.store.close();

    const second = boot();
    const rows = (await second.call('GET', '/board')).json as BoardRow[];
    expect(rows.find((r) => r.member.id === sam)?.received).toBe(1);
    expect((await second.call('GET', '/health')).json).toMatchObject({
      ok: true,
      events: 3,
      members: 2,
    });
  });

  it('refuses writes without an identity, and unknown identities', async () => {
    const { call, join } = boot();
    const sam = await join('Sam');
    expect(
      (await call('POST', '/batons', { body: { targetId: sam, quote: 'anonyme' } })).status,
    ).toBe(401);
    expect(
      (await call('POST', '/batons', { as: 'ghost', body: { targetId: sam, quote: 'fantôme' } }))
        .status,
    ).toBe(401);
    expect((await call('PUT', '/batons/x/rating', { body: { score: 3 } })).status).toBe(401);
    expect((await call('POST', '/batons/x/undo', {})).status).toBe(401);
  });

  it('maps domain errors to HTTP statuses', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    expect((await call('POST', '/members', { body: { displayName: 'alex' } })).status).toBe(409);
    expect((await call('POST', '/members', { body: {} })).status).toBe(422);
    expect(
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'x' } })).status,
    ).toBe(422);
    expect((await call('POST', '/batons', { as: alex, body: 'pas du json' })).status).toBe(422);
    const id = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'abc' } }))
        .json as JokeView
    ).id;
    expect(
      (await call('PUT', `/batons/${id}/rating`, { as: sam, body: { score: 5 } })).status,
    ).toBe(403);
    await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'deux' } });
    const third = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'trois' },
    });
    expect(third.status).toBe(429);
    expect(third.json).toMatchObject({ error: { code: 'QUOTA' } });
    expect((await call('GET', '/batons/nope')).status).toBe(404);
    expect((await call('GET', '/nope')).status).toBe(404);
  });

  it('reports each given bâton, and a failing report never fails the bâton (#50)', async () => {
    const reported: string[] = [];
    const { call, join } = boot({
      onBatonGiven: (id) => {
        reported.push(id);
        throw new Error('Teams is down');
      },
    });
    const alex = await join('Alex');
    const sam = await join('Sam');

    const given = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'Hop' },
    });
    expect(given.status).toBe(201);
    expect(reported).toEqual([(given.json as JokeView).id]);

    const refused = await call('POST', '/batons', {
      as: alex,
      body: { targetId: 'nobody', quote: 'x' },
    });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(reported).toHaveLength(1);
  });

  it('gives a star with its reason, once per key, and reports it (#56)', async () => {
    const reported: string[] = [];
    const { call, join } = boot({ onStarGiven: (id) => void reported.push(id) });
    const alex = await join('Alex');
    const olivier = await join('Olivier');

    expect(
      (await call('POST', '/stars', { body: { targetId: olivier, reason: 'x' } })).status,
    ).toBe(401);
    const body = { targetId: olivier, reason: 'Bug en prod un vendredi' };
    const given = await call('POST', '/stars', { as: alex, body, key: 'k-star' });
    expect(given.status).toBe(201);
    const star = given.json as StarView;
    expect(star).toMatchObject({
      reason: 'Bug en prod un vendredi',
      target: { displayName: 'Olivier' },
      giver: { displayName: 'Alex' },
      undoMsLeft: RULES.undoWindowMs,
    });
    // A retry gives the same star back; the Teams notifier keys on its id, so no second message.
    const retried = await call('POST', '/stars', { as: alex, body, key: 'k-star' });
    expect((retried.json as StarView).id).toBe(star.id);
    expect(new Set(reported)).toEqual(new Set([star.id]));
    expect((await call('GET', '/stars')).json).toMatchObject([{ id: star.id }]);
    const rows = (await call('GET', '/board')).json as BoardRow[];
    expect(rows.find((r) => r.member.id === olivier)).toMatchObject({ stars: 1, received: 0 });
    const profile = (await call('GET', `/members/${olivier}`)).json as MemberProfile;
    expect(profile.starsReceived).toMatchObject([{ id: star.id }]);

    expect(
      (await call('POST', '/stars', { as: alex, body: { targetId: olivier, reason: '' } })).status,
    ).toBe(422);
    expect((await call('POST', '/stars', { as: alex, body: {} })).status).toBe(422);
    await call('POST', '/batons', {
      as: alex,
      body: { targetId: olivier, quote: 'Hop' },
      key: 'k-b',
    });
    expect((await call('POST', '/stars', { as: alex, body, key: 'k-b' })).status).toBe(409);
  });

  it('undoes a star within 60 seconds only, by its giver', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const olivier = await join('Olivier');
    const give = async () =>
      (
        (await call('POST', '/stars', { as: alex, body: { targetId: olivier, reason: 'oups' } }))
          .json as StarView
      ).id;
    const quick = await give();
    expect((await call('POST', `/stars/${quick}/undo`)).status).toBe(401);
    expect((await call('POST', `/stars/${quick}/undo`, { as: olivier })).status).toBe(403);
    const undone = await call('POST', `/stars/${quick}/undo`, { as: alex });
    expect(undone.status).toBe(200);
    expect((undone.json as StarView).status).toBe('undone');

    const late = await give();
    now += RULES.undoWindowMs + 1;
    expect((await call('POST', `/stars/${late}/undo`, { as: alex })).status).toBe(409);
    expect((await call('POST', '/stars/nope/undo', { as: alex })).status).toBe(404);
  });

  it('refuses an idempotency key that another kind of request used, instead of misreading it', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/stars', {
      as: alex,
      body: { targetId: sam, reason: 'Bug en prod' },
      key: 'k-1',
    });
    const baton = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'Hop' },
      key: 'k-1',
    });
    expect(baton.status).toBe(409);
    expect(baton.json).toMatchObject({ error: { code: 'CONFLICT' } });
    const member = await call('POST', '/members', { body: { displayName: 'Lou' }, key: 'k-1' });
    expect(member.status).toBe(409);
    const rows = (await call('GET', '/board')).json as BoardRow[];
    expect(rows.find((r) => r.member.id === sam)?.received).toBe(0);
  });

  it('lets the author and the giver edit the joke for a day only', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const lou = await join('Lou');
    const id = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'Une blage' } }))
        .json as JokeView
    ).id;
    const path = `/batons/${id}/joke`;
    expect((await call('PUT', path, { body: { quote: 'Une blague' } })).status).toBe(401);
    expect((await call('PUT', path, { as: lou, body: { quote: 'Une blague' } })).status).toBe(403);
    expect((await call('PUT', path, { as: alex, body: { quote: 'a' } })).status).toBe(422);
    expect((await call('PUT', path, { as: alex, body: {} })).status).toBe(422);
    expect(
      (await call('PUT', '/batons/nope/joke', { as: alex, body: { quote: 'Une blague' } })).status,
    ).toBe(404);

    const edited = await call('PUT', path, {
      as: sam,
      body: { quote: 'Une blague', context: 'En daily' },
    });
    expect(edited.status).toBe(200);
    expect(edited.json).toMatchObject({ quote: 'Une blague', context: 'En daily' });
    expect((edited.json as JokeView).editedAt).not.toBeNull();
    const seen = (await call('GET', `/batons/${id}`, { as: lou })).json as JokeView;
    expect(seen).toMatchObject({ quote: 'Une blague', editMsLeft: 0 });

    // A late retry of an older edit, with its key, gives the newer text back untouched.
    await call('PUT', path, { as: alex, body: { quote: 'Première version' }, key: 'k-edit' });
    await call('PUT', path, { as: sam, body: { quote: 'Version de Sam' } });
    const retried = await call('PUT', path, {
      as: alex,
      body: { quote: 'Première version' },
      key: 'k-edit',
    });
    expect((retried.json as JokeView).quote).toBe('Version de Sam');

    now += RULES.editWindowMs + 1;
    expect((await call('PUT', path, { as: alex, body: { quote: 'Trop tard' } })).status).toBe(409);
  });

  it('gives one bâton to the authors of a joke told together (#96)', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const lou = await join('Lou');
    const given = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, coAuthorIds: [lou], quote: 'Le batt-riz, à deux voix' },
    });
    expect(given.status).toBe(201);
    expect(given.json).toMatchObject({ target: { id: sam }, coAuthors: [{ id: lou }] });
    const rows = (await call('GET', '/board')).json as BoardRow[];
    expect(rows.find((r) => r.member.id === sam)?.received).toBe(1);
    expect(rows.find((r) => r.member.id === lou)?.received).toBe(1);
    const id = (given.json as JokeView).id;
    expect(
      (await call('PUT', `/batons/${id}/rating`, { as: lou, body: { score: 3 } })).status,
    ).toBe(403);
    expect(
      (
        await call('POST', '/batons', {
          as: alex,
          body: { targetId: sam, coAuthorIds: ['nobody'], quote: 'Fantôme' },
        })
      ).status,
    ).toBe(404);
  });

  it('refuses a bâton the form did not show was already there: maybe the same joke (#101)', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const lou = await join('Lou');
    const first = await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'Le batt-riz' },
    });
    now += 30_000;
    const blind = await call('POST', '/batons', {
      as: lou,
      body: { targetId: sam, quote: 'Le riz qui se bat', shownRecent: [] },
      key: 'lou-1',
    });
    expect(blind).toMatchObject({ status: 409, json: { error: { code: 'DUPLICATE' } } });
    // Refused, the key was not spent: the same form sends again once the giver has seen it.
    const told = await call('POST', '/batons', {
      as: lou,
      body: { targetId: sam, quote: 'Une autre', shownRecent: [(first.json as JokeView).id] },
      key: 'lou-1',
    });
    expect(told.status).toBe(201);
  });

  it('undoes within 60 seconds only', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const quick = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'oups' } }))
        .json as JokeView
    ).id;
    now += 30_000;
    const undone = await call('POST', `/batons/${quick}/undo`, { as: alex });
    expect(undone.status).toBe(200);
    expect((undone.json as JokeView).status).toBe('undone');

    const late = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'trop tard' } }))
        .json as JokeView
    ).id;
    now += RULES.undoWindowMs + 1;
    expect((await call('POST', `/batons/${late}/undo`, { as: alex })).status).toBe(409);
    const rows = (await call('GET', '/board')).json as BoardRow[];
    expect(rows.find((r) => r.member.id === sam)?.received).toBe(1);
  });

  it('creates one bâton per idempotency key, even on retry', async () => {
    const { call, join, store } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const key = randomUUID();
    const first = await call('POST', '/batons', {
      as: alex,
      key,
      body: { targetId: sam, quote: 'double clic' },
    });
    const retry = await call('POST', '/batons', {
      as: alex,
      key,
      body: { targetId: sam, quote: 'double clic' },
    });
    expect(retry.status).toBe(201);
    expect((retry.json as JokeView).id).toBe((first.json as JokeView).id);
    expect(store.readAll().filter((e) => e.type === 'BatonGiven')).toHaveLength(1);
  });

  it('exports the log as NDJSON that replays to the same board', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'exportée' } });
    const exported = await call('GET', '/export');
    expect(exported.status).toBe(200);
    expect(exported.json).toMatch(/\n$/);
    const events = (exported.json as string)
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as DomainEvent);
    expect(events.map((e) => e.type)).toEqual(['MemberJoined', 'MemberJoined', 'BatonGiven']);
    expect(board(replay(events))).toEqual((await call('GET', '/board')).json);
  });

  it('hides ratings from a viewer who has not voted', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const camille = await join('Camille');
    const noe = await join('Noé');
    const id = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'secret' } }))
        .json as JokeView
    ).id;
    await call('PUT', `/batons/${id}/rating`, { as: camille, body: { score: 5 } });
    expect(((await call('GET', `/batons/${id}`, { as: noe })).json as JokeView).ratings).toBeNull();
    expect(
      ((await call('GET', `/batons/${id}`, { as: camille })).json as JokeView).ratings?.count,
    ).toBe(1);
  });

  it('returns the jokes a member told, with the viewer’s own rating', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const camille = await join('Camille');
    const joke = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'la sienne' } }))
        .json as JokeView
    ).id;
    await call('PUT', `/batons/${joke}/rating`, { as: camille, body: { score: 3 } });

    const profile = await call('GET', `/members/${sam}`, { as: camille });
    expect(profile.status).toBe(200);
    expect(profile.json as MemberProfile).toMatchObject({
      member: { id: sam, displayName: 'Sam' },
      received: 1,
      jokes: [{ id: joke, quote: 'la sienne', myRating: 3, average: 3, ratingCount: 1 }],
    });
    expect((await call('GET', '/members/ghost')).status).toBe(404);
  });

  it('returns when bad jokes happen, for the team or one member', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'mardi 11 h' } });

    const team = (await call('GET', '/stats')).json as TimeStats;
    expect(team).toMatchObject({ member: null, total: 1, busiestWeekday: 1, busiestHour: 11 });
    const mine = (await call('GET', `/stats?member=${alex}`)).json as TimeStats;
    expect(mine).toMatchObject({ member: { id: alex }, total: 0, busiestHour: null });
    expect((await call('GET', '/stats?member=ghost')).status).toBe(404);
  });

  it('returns a year-long calendar ending today (Paris)', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'au calendrier' } });

    const calendar = (await call('GET', `/calendar?member=${sam}`)).json as JokeCalendar;
    expect(calendar).toMatchObject({ to: '2026-10-06', total: 1, activeDays: 1, max: 1 });
    expect(calendar.weeks).toHaveLength(53);
    expect(calendar.weeks.at(-1)?.[1]).toEqual({ day: '2026-10-06', count: 1 });
    expect((await call('GET', '/calendar?member=ghost')).status).toBe(404);
  });

  it('lists the available Rewinds and serves one per member', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'pour le rewind' } });

    const list = (await call('GET', '/rewinds')).json as {
      months: RewindPeriodInfo[];
      years: RewindPeriodInfo[];
    };
    expect(list.months.map((m) => m.key)).toEqual(['2026-10']);
    expect(list.years.map((y) => y.key)).toEqual(['2026']);

    const mine = (await call('GET', '/rewinds/2026-10', { as: sam })).json as Rewind;
    expect(mine).toMatchObject({
      member: { id: sam },
      me: { received: 1, rank: 1 },
      period: { label: 'octobre 2026', complete: false },
    });
    expect((await call('GET', '/rewinds/2026-10')).status).toBe(401);
    expect((await call('GET', '/rewinds/octobre', { as: sam })).status).toBe(422);
  });

  it('serves a colleague’s Rewind through the shared link, without their average rating', async () => {
    const { call, join } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const camille = await join('Camille');
    const joke = (
      (await call('POST', '/batons', { as: alex, body: { targetId: sam, quote: 'partagée' } }))
        .json as JokeView
    ).id;
    await call('PUT', `/batons/${joke}/rating`, { as: camille, body: { score: 2 } });

    const own = (await call('GET', `/rewinds/2026-10?member=${camille}`, { as: camille }))
      .json as Rewind;
    expect(own).toMatchObject({ member: { id: camille }, ratingsGiven: 1, averageGiven: 2 });

    const seen = await call('GET', `/rewinds/2026-10?member=${camille}`, { as: alex });
    expect(seen.status).toBe(200);
    expect(seen.json).toMatchObject({
      member: { id: camille },
      ratingsGiven: 1,
      averageGiven: null,
    });
    expect((await call('GET', `/rewinds/2026-10?member=${sam}`, { as: alex })).json).toMatchObject({
      member: { id: sam },
      me: { received: 1, rank: 1 },
    });

    expect((await call('GET', `/rewinds/2026-10?member=${sam}`)).status).toBe(401);
    expect((await call('GET', '/rewinds/2026-10?member=ghost', { as: alex })).status).toBe(404);
    expect((await call('GET', `/rewinds/octobre?member=${sam}`, { as: alex })).status).toBe(422);
  });

  it('exports every bâton as a CSV file for French spreadsheets', async () => {
    const { call, join, store, service } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    const camille = await join('Camille');
    const joke = (
      (
        await call('POST', '/batons', {
          as: alex,
          body: { targetId: sam, quote: 'Je peux vous "joindre" ?', context: 'revue; SQL' },
        })
      ).json as JokeView
    ).id;
    await call('PUT', `/batons/${joke}/rating`, { as: camille, body: { score: 4 } });

    const app = createApp({ service, avatars: store.avatars });
    const res = await app.request('/api/export.csv', { headers: { [MEMBER_HEADER]: camille } });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="batonator-2026-10-06.csv"',
    );
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM: Excel reads it as UTF-8
    const lines = new TextDecoder().decode(bytes).split('\r\n');
    expect(lines[0]).toBe(
      'Date de la blague;Bâton planté le;Auteur;Bâton de;Contexte;Blague;Témoins;Votes;Moyenne;Statut',
    );
    expect(lines[1]).toBe(
      '2026-10-06;2026-10-06 11:00;Sam;Alex;"revue; SQL";"Je peux vous ""joindre"" ?";;1;4;actif',
    );

    const anonymous = await (await app.request('/api/export.csv')).text();
    expect(anonymous.split('\r\n')[1]?.endsWith(';1;;actif')).toBe(true);
    expect(store.count()).toBe(5);
  });
});

describe('achievements', () => {
  it('computes the badges and records the showcase of the member asking', async () => {
    const { call, join, service } = boot();
    const alex = await join('Alex');
    const sam = await join('Sam');
    await call('POST', '/batons', {
      as: alex,
      body: { targetId: sam, quote: 'Toc toc. Qui est là ?' },
    });

    const mine = await call('GET', `/members/${sam}/achievements`);
    expect(mine.status).toBe(200);
    const badges = mine.json as MemberAchievements;
    expect(badges).toMatchObject({ unlocked: 2, showcaseChosen: false, team: 2 });
    expect(badges.showcase).toEqual(['toctoc', 'bucheron']);
    expect((await call('GET', '/members/nobody/achievements')).status).toBe(404);

    const team = (await call('GET', '/achievements')).json as TeamAchievementRow[];
    expect(team.find((r) => r.member.id === sam)).toMatchObject({
      unlocked: 2,
      rarest: { id: 'toctoc' },
    });

    const showcase = { pinned: ['bucheron'], title: 'toctoc' };
    expect((await call('PUT', '/me/showcase', { body: showcase })).status).toBe(401);
    expect((await call('PUT', '/me/showcase', { as: sam, body: { pinned: 'x' } })).status).toBe(
      422,
    );
    expect((await call('PUT', '/me/showcase', { as: alex, body: showcase })).status).toBe(403);
    const chosen = await call('PUT', '/me/showcase', { as: sam, body: showcase });
    expect(chosen.status).toBe(200);
    expect(chosen.json).toMatchObject({
      showcase: ['bucheron'],
      showcaseChosen: true,
      title: { id: 'toctoc', text: 'Portier' },
    });

    // The choice is in the log: a restart replays it.
    const events = service.store.readAll();
    expect(events.at(-1)).toMatchObject({ type: 'ShowcaseChanged', actorId: sam });
    const restarted = boot();
    const again = (await restarted.call('GET', `/members/${sam}/achievements`)).json;
    expect(again).toMatchObject({ showcase: ['bucheron'], title: { id: 'toctoc' } });
  });
});

describe('SqliteEventStore', () => {
  it('refuses to update or delete an event (append-only triggers)', async () => {
    const { join, store } = boot();
    await join('Alex');
    store.close();
    const { DatabaseSync } = await import('node:sqlite');
    const raw = new DatabaseSync(dbPath);
    try {
      expect(() => raw.exec("UPDATE events SET data = '{}'")).toThrow(/append-only/);
      expect(() => raw.exec('DELETE FROM events')).toThrow(/append-only/);
      expect((raw.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number }).n).toBe(1);
    } finally {
      raw.close();
    }
  });

  it('rolls back a batch when one event fails', () => {
    const { store, service } = boot();
    const event = {
      eventId: 'dup',
      type: 'MemberJoined' as const,
      schemaVersion: 1 as const,
      occurredAt: '2026-10-06T09:00:00.000Z',
      actorId: 'm1',
      data: { memberId: 'm1', displayName: 'A' },
    };
    expect(() => store.append([event, { ...event }])).toThrow();
    expect(store.count()).toBe(0);
    expect(service.state.members.size).toBe(0);
  });

  it('makes a backup copy that reads back the same events', async () => {
    const { join, store } = boot();
    await join('Alex');
    await join('Sam');
    const copyPath = pathJoin(dir, 'backup', 'copy.sqlite');
    store.backupTo(copyPath);
    const copy = new SqliteEventStore(copyPath);
    stores.push(copy);
    expect(copy.readAll()).toEqual(store.readAll());
  });
});
