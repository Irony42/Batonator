import { describe, expect, it } from 'vitest';
import type { DomainEvent } from './events.ts';
import { addDays, isValidDay, utcDay } from './rules.ts';
import { apply, emptyState, replay } from './state.ts';

const base = { schemaVersion: 1 as const, occurredAt: '2026-10-06T09:00:00.000Z', actorId: 'm1' };

describe('apply', () => {
  it('rejects events that reference an unknown bâton', () => {
    const undone: DomainEvent = {
      ...base,
      eventId: 'e1',
      type: 'BatonUndone',
      data: { batonId: 'missing', givenEventId: 'x' },
    };
    expect(() => apply(emptyState(), undone)).toThrow(/unknown baton/);
  });

  it('rejects unknown event types instead of silently skipping them', () => {
    const weird = {
      ...base,
      eventId: 'e1',
      type: 'BatonStolen',
      data: {},
    } as unknown as DomainEvent;
    expect(() => apply(emptyState(), weird)).toThrow(/Unknown event type/);
  });

  it('counts the events it applied', () => {
    const joined: DomainEvent = {
      ...base,
      eventId: 'e1',
      type: 'MemberJoined',
      data: { memberId: 'm1', displayName: 'Sam' },
    };
    expect(replay([joined]).eventCount).toBe(1);
  });
});

describe('rating scale (docs/adr/0009)', () => {
  const joke: DomainEvent[] = [
    { ...base, eventId: 'e1', type: 'MemberJoined', data: { memberId: 'm1', displayName: 'Sam' } },
    { ...base, eventId: 'e2', type: 'MemberJoined', data: { memberId: 'm2', displayName: 'Lou' } },
    { ...base, eventId: 'e3', type: 'MemberJoined', data: { memberId: 'm3', displayName: 'Noé' } },
    {
      ...base,
      eventId: 'e4',
      type: 'BatonGiven',
      data: {
        batonId: 'b1',
        targetId: 'm1',
        giverId: 'm2',
        quote: 'blague',
        context: '',
        jokeDate: '2026-10-06',
        witnesses: [],
      },
    },
  ];

  it('reads a version 1 rating upside down: 5 was the worst joke, it is now 1', () => {
    const state = replay([
      ...joke,
      {
        ...base,
        eventId: 'e5',
        type: 'JokeRated',
        data: { batonId: 'b1', raterId: 'm2', value: 5 },
      },
      {
        ...base,
        eventId: 'e6',
        type: 'JokeRated',
        data: { batonId: 'b1', raterId: 'm3', value: 4 },
      },
      {
        ...base,
        eventId: 'e7',
        type: 'RatingChanged',
        data: { batonId: 'b1', raterId: 'm3', value: 2, previous: 4 },
      },
    ]);
    const ratings = state.batons.get('b1')!.ratings;
    expect(ratings.get('m2')).toBe(1);
    expect(ratings.get('m3')).toBe(4);
  });

  it('reads a version 2 rating as it is: 5 is the best joke', () => {
    const v2 = { ...base, schemaVersion: 2 as const };
    const state = replay([
      ...joke,
      { ...v2, eventId: 'e5', type: 'JokeRated', data: { batonId: 'b1', raterId: 'm2', value: 5 } },
      {
        ...v2,
        eventId: 'e6',
        type: 'RatingChanged',
        data: { batonId: 'b1', raterId: 'm2', value: 2, previous: 5 },
      },
      { ...v2, eventId: 'e7', type: 'JokeRated', data: { batonId: 'b1', raterId: 'm3', value: 5 } },
    ]);
    const ratings = state.batons.get('b1')!.ratings;
    expect(ratings.get('m2')).toBe(2);
    expect(ratings.get('m3')).toBe(5);
  });

  it('mixes both versions: a vote changed after the switch is read on the new scale', () => {
    const state = replay([
      ...joke,
      {
        ...base,
        eventId: 'e5',
        type: 'JokeRated',
        data: { batonId: 'b1', raterId: 'm2', value: 5 },
      },
      {
        ...base,
        schemaVersion: 2,
        eventId: 'e6',
        type: 'RatingChanged',
        // `previous` is on the new scale too: the projection already held 1.
        data: { batonId: 'b1', raterId: 'm2', value: 3, previous: 1 },
      },
    ]);
    expect(state.batons.get('b1')!.ratings.get('m2')).toBe(3);
  });
});

describe('dates', () => {
  it('works on UTC days', () => {
    expect(utcDay('2026-10-06T23:30:00.000+02:00')).toBe('2026-10-06');
    expect(utcDay(new Date('2026-10-06T00:30:00.000+02:00'))).toBe('2026-10-05');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('validates calendar days', () => {
    expect(isValidDay('2026-10-06')).toBe(true);
    expect(isValidDay('2026-02-29')).toBe(false);
    expect(isValidDay('2026-1-6')).toBe(false);
  });
});

describe('MemberLinked', () => {
  it('rejects a link to an unknown member', () => {
    const linked: DomainEvent = {
      ...base,
      eventId: 'e1',
      type: 'MemberLinked',
      data: { memberId: 'ghost', accountId: 'acc', email: 'a@b.c' },
    };
    expect(() => apply(emptyState(), linked)).toThrow(/unknown member/);
  });
});
