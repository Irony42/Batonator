// Property-based tests: the guarantees behind "never lose the count".
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { unlockedAchievements } from './achievements.ts';
import {
  changeAvatar,
  changeShowcase,
  editJoke,
  giveBaton,
  giveStar,
  hideJoke,
  joinMember,
  linkAccount,
  rateJoke,
  removeAvatar,
  revealJoke,
  undoBaton,
  undoStar,
} from './commands.ts';
import { EVENT_TYPES, type DomainEvent } from './events.ts';
import { board } from './queries.ts';
import { replay, type State } from './state.ts';
import { harness } from './testing.ts';

type Op =
  | { kind: 'give'; giver: number; target: number; quote: string; coAuthors: number[] }
  | { kind: 'undo'; actor: number; pick: number }
  | { kind: 'rate'; rater: number; pick: number; value: number }
  | { kind: 'secret'; actor: number; pick: number; hide: boolean }
  | { kind: 'edit'; actor: number; pick: number; quote: string }
  | { kind: 'link'; member: number; account: number }
  | { kind: 'star'; giver: number; target: number; reason: string }
  | { kind: 'unstar'; actor: number; pick: number }
  | { kind: 'avatar'; member: number; photo: number }
  | { kind: 'showcase'; member: number; pick: number; title: boolean }
  | { kind: 'wait'; ms: number };

const TEAM = 6;
const member = fc.integer({ min: 0, max: TEAM - 1 });
const op: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant('give' as const),
      giver: member,
      target: member,
      quote: fc.string({ minLength: 0, maxLength: 12 }),
      // Mostly one author, sometimes a joke told together (#96).
      coAuthors: fc.oneof(
        { weight: 3, arbitrary: fc.constant<number[]>([]) },
        { weight: 1, arbitrary: fc.array(member, { maxLength: 3 }) },
      ),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({ kind: fc.constant('undo' as const), actor: member, pick: fc.nat() }),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant('rate' as const),
      rater: member,
      pick: fc.nat(),
      value: fc.integer({ min: 0, max: 6 }),
    }),
  },
  {
    // Only the author or the giver may hide or reveal: often enough that both happen.
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant('secret' as const),
      actor: member,
      pick: fc.nat(),
      hide: fc.boolean(),
    }),
  },
  {
    // Only the author or the giver may edit, within a day: often enough that it happens.
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant('edit' as const),
      actor: member,
      pick: fc.nat(),
      quote: fc.string({ minLength: 0, maxLength: 12 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant('link' as const),
      member,
      account: fc.integer({ min: 0, max: TEAM }),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant('star' as const),
      giver: member,
      target: member,
      reason: fc.string({ minLength: 0, maxLength: 12 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({ kind: fc.constant('unstar' as const), actor: member, pick: fc.nat() }),
  },
  {
    weight: 1,
    // Photo 0 removes the photo; the others pick among a few hashes, so a change can be a no-op.
    arbitrary: fc.record({
      kind: fc.constant('avatar' as const),
      member,
      photo: fc.integer({ min: 0, max: 3 }),
    }),
  },
  {
    weight: 1,
    // Pins one of the member's unlocked badges (none yet: an empty showcase, still a choice).
    arbitrary: fc.record({
      kind: fc.constant('showcase' as const),
      member,
      pick: fc.nat(),
      title: fc.boolean(),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant('wait' as const),
      ms: fc.integer({ min: 0, max: 36 * 3_600_000 }),
    }),
  },
);

/** Runs random operations through the commands, the way the API does. Rejections are fine. */
function simulate(ops: Op[]) {
  const h = harness();
  const ids: string[] = [];
  for (let i = 0; i < TEAM; i += 1) {
    const result = joinMember(h.state, { displayName: `Membre ${i}` }, h.ctx);
    h.run(result);
    ids.push((h.log.at(-1) as Extract<DomainEvent, { type: 'MemberJoined' }>).data.memberId);
  }
  const snapshots: { events: number; received: Map<string, number> }[] = [];
  for (const o of ops) {
    const batons = [...h.state.batons.keys()];
    const pick = (n: number) => batons[n % Math.max(1, batons.length)] ?? 'none';
    const stars = [...h.state.stars.keys()];
    const pickStar = (n: number) => stars[n % Math.max(1, stars.length)] ?? 'none';
    const result =
      o.kind === 'give'
        ? giveBaton(
            h.state,
            ids[o.giver]!,
            {
              targetId: ids[o.target]!,
              quote: o.quote,
              coAuthorIds: o.coAuthors.map((i) => ids[i]!),
            },
            h.ctx,
          )
        : o.kind === 'undo'
          ? undoBaton(h.state, ids[o.actor]!, pick(o.pick), h.ctx)
          : o.kind === 'rate'
            ? rateJoke(h.state, ids[o.rater]!, pick(o.pick), o.value, h.ctx)
            : o.kind === 'secret'
              ? (o.hide ? hideJoke : revealJoke)(h.state, ids[o.actor]!, pick(o.pick), h.ctx)
              : o.kind === 'edit'
                ? editJoke(h.state, ids[o.actor]!, pick(o.pick), { quote: o.quote }, h.ctx)
                : o.kind === 'star'
                  ? giveStar(
                      h.state,
                      ids[o.giver]!,
                      { targetId: ids[o.target]!, reason: o.reason },
                      h.ctx,
                    )
                  : o.kind === 'unstar'
                    ? undoStar(h.state, ids[o.actor]!, pickStar(o.pick), h.ctx)
                    : o.kind === 'link'
                      ? linkAccount(
                          h.state,
                          { accountId: `acc-${o.account}`, email: `m${o.account}@shortways.com` },
                          ids[o.member]!,
                          h.ctx,
                        )
                      : o.kind === 'showcase'
                        ? showcase(h, ids[o.member]!, o.pick, o.title)
                        : o.kind === 'avatar'
                          ? o.photo === 0
                            ? removeAvatar(h.state, ids[o.member]!, h.ctx)
                            : changeAvatar(
                                h.state,
                                ids[o.member]!,
                                String(o.photo).repeat(64),
                                h.ctx,
                              )
                          : (h.ctx.advance(o.ms), { ok: true as const, value: [] });
    if (result.ok) h.run(result);
    snapshots.push({ events: h.log.length, received: receivedByMember(h.state) });
  }
  return { ...h, snapshots };
}

function showcase(h: ReturnType<typeof harness>, memberId: string, pick: number, title: boolean) {
  const unlocked = [...unlockedAchievements(h.state, memberId, h.ctx.now)];
  const pinned = unlocked.length ? [unlocked[pick % unlocked.length]!] : [];
  return changeShowcase(
    h.state,
    memberId,
    { pinned, title: title ? (pinned[0] ?? null) : null },
    h.ctx,
  );
}

/** Whether the joke was secret when this rating was recorded: replays the log up to it. */
function hiddenWhenRated(log: DomainEvent[], rating: DomainEvent): boolean {
  return replay(log.slice(0, log.indexOf(rating))).batons.get(
    (rating as Extract<DomainEvent, { type: 'JokeRated' }>).data.batonId,
  )!.hidden;
}

function receivedByMember(state: State): Map<string, number> {
  return new Map(board(state).map((row) => [row.member.id, row.received]));
}

function comparable(state: State) {
  return {
    members: [...state.members.entries()],
    batons: [...state.batons.entries()].map(([id, b]) => [
      id,
      { ...b, ratings: [...b.ratings.entries()], ratedAt: [...b.ratedAt.entries()] },
    ]),
    stars: [...state.stars.entries()],
    accounts: [...state.accounts.entries()],
    ratingChanges: [...state.ratingChanges.entries()],
    eventCount: state.eventCount,
  };
}

describe('event log properties', () => {
  it('the random operations produce every event type, so the properties cover them all', () => {
    // A new event type needs its command in `op` above: otherwise replay is never checked with it.
    const seen = new Set<string>();
    fc.assert(
      fc.property(fc.array(op, { minLength: 40, maxLength: 80 }), (ops) => {
        for (const event of simulate(ops).log) seen.add(event.type);
      }),
      { numRuns: 30, seed: 56 },
    );
    expect([...seen].sort()).toEqual([...EVENT_TYPES].sort());
  });

  it('replaying the log rebuilds exactly the live state', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 80 }), (ops) => {
        const { state, log } = simulate(ops);
        expect(comparable(replay(log))).toEqual(comparable(state));
        // Replaying through JSON (what the database stores) gives the same state.
        const roundTrip = log.map((e) => JSON.parse(JSON.stringify(e)) as DomainEvent);
        expect(comparable(replay(roundTrip))).toEqual(comparable(state));
      }),
      { numRuns: 300 },
    );
  });

  it('a count only goes down through a recorded BatonUndone', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 80 }), (ops) => {
        const { log, snapshots } = simulate(ops);
        for (let i = 1; i < snapshots.length; i += 1) {
          const before = snapshots[i - 1]!;
          const after = snapshots[i]!;
          const newEvents = log.slice(before.events, after.events);
          for (const [memberId, count] of after.received) {
            const previous = before.received.get(memberId) ?? 0;
            if (count < previous) {
              expect(newEvents.some((e) => e.type === 'BatonUndone')).toBe(true);
              expect(previous - count).toBe(1);
            }
          }
        }
      }),
      { numRuns: 300 },
    );
  });

  it('a star count only goes down through a recorded StarUndone', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 80 }), (ops) => {
        const { state, log } = simulate(ops);
        const given = log.filter((e) => e.type === 'StarGiven').length;
        const undone = log.filter((e) => e.type === 'StarUndone').length;
        expect(board(state).reduce((sum, row) => sum + row.stars, 0)).toBe(given - undone);
      }),
      { numRuns: 300 },
    );
  });

  it('the board total always equals the authors of the active bâtons', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 80 }), (ops) => {
        const { state, log } = simulate(ops);
        // Each author of a joke told together gets the bâton (#96).
        const authors = (e: DomainEvent) =>
          e.type === 'BatonGiven' ? 1 + (e.data.coAuthorIds?.length ?? 0) : 0;
        const undoneIds = new Set(
          log.flatMap((e) => (e.type === 'BatonUndone' ? [e.data.batonId] : [])),
        );
        const expected = log
          .filter((e) => e.type === 'BatonGiven' && !undoneIds.has(e.data.batonId))
          .reduce((sum, e) => sum + authors(e), 0);
        const total = board(state).reduce((sum, row) => sum + row.received, 0);
        expect(total).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });

  it('every accepted event respects the rules it was checked against', () => {
    fc.assert(
      fc.property(fc.array(op, { maxLength: 80 }), (ops) => {
        const { state, log } = simulate(ops);
        for (const event of log) {
          if (event.type === 'JokeRated' || event.type === 'RatingChanged') {
            const baton = state.batons.get(event.data.batonId)!;
            expect(event.data.raterId).not.toBe(baton.targetId);
            expect(hiddenWhenRated(log, event)).toBe(false);
            expect([1, 2, 3, 4, 5]).toContain(event.data.value);
          }
        }
        expect(new Set(log.map((e) => e.eventId)).size).toBe(log.length);
      }),
      { numRuns: 200 },
    );
  });
});
