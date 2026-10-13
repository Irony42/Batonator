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
