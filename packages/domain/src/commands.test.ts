import { describe, expect, it } from 'vitest';
import {
  editJoke,
  giveBaton,
  giveStar,
  joinMember,
  rateJoke,
  undoBaton,
  undoStar,
} from './commands.ts';
import type { BatonGiven, DomainEvent, StarGiven } from './events.ts';
import { DAY, RULES } from './rules.ts';
import { harness } from './testing.ts';

function team(...names: string[]) {
  const h = harness();
  const ids = names.map((displayName) => {
    const [event] = h.run(joinMember(h.state, { displayName }, h.ctx));
    return (event as Extract<DomainEvent, { type: 'MemberJoined' }>).data.memberId;
  });
  return { ...h, ids };
}

function give(h: ReturnType<typeof team>, giver: string, target: string, quote = 'Une blague') {
  const [event] = h.run(giveBaton(h.state, giver, { targetId: target, quote }, h.ctx));
  return (event as BatonGiven).data.batonId;
}

describe('joinMember', () => {
  it('adds a member with a trimmed name', () => {
    const h = harness();
    const result = joinMember(h.state, { displayName: '  Sam   Blagueur ' }, h.ctx);
    expect(result.ok && result.value[0]).toMatchObject({
      type: 'MemberJoined',
      data: { displayName: 'Sam Blagueur' },
    });
  });

  it('rejects an empty or too long name', () => {
    const h = harness();
    expect(joinMember(h.state, { displayName: '   ' }, h.ctx)).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(joinMember(h.state, { displayName: 'x'.repeat(41) }, h.ctx)).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
  });

  it('rejects a duplicate name, case-insensitively', () => {
    const h = team('Camille');
    expect(joinMember(h.state, { displayName: 'camille' }, h.ctx)).toMatchObject({
      ok: false,
      error: { code: 'CONFLICT' },
    });
  });
});

describe('giveBaton', () => {
  it('records the joke, the giver and today as the joke date', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const result = giveBaton(
      h.state,
      alex,
      { targetId: sam, quote: '  Je peux vous joindre ?  ', context: 'Revue SQL' },
      h.ctx,
    );
    expect(result.ok && result.value[0]).toMatchObject({
      type: 'BatonGiven',
      actorId: alex,
      data: {
        giverId: alex,
        targetId: sam,
        quote: 'Je peux vous joindre ?',
        context: 'Revue SQL',
        jokeDate: '2026-10-06',
        witnesses: [],
      },
    });
  });

  it('rejects unknown giver, target or witness', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    expect(giveBaton(h.state, 'ghost', { targetId: sam, quote: 'abc' }, h.ctx)).toMatchObject({
      error: { code: 'UNKNOWN_MEMBER' },
    });
    expect(giveBaton(h.state, alex, { targetId: 'ghost', quote: 'abc' }, h.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    expect(
      giveBaton(h.state, alex, { targetId: sam, quote: 'abc', witnesses: ['ghost'] }, h.ctx),
    ).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('validates quote and context length', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    for (const quote of ['ab', 'x'.repeat(RULES.quoteMax + 1)]) {
      expect(giveBaton(h.state, alex, { targetId: sam, quote }, h.ctx)).toMatchObject({
        error: { code: 'VALIDATION' },
      });
    }
    expect(
      giveBaton(
        h.state,
        alex,
        { targetId: sam, quote: 'abc', context: 'x'.repeat(RULES.contextMax + 1) },
        h.ctx,
      ),
    ).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('accepts a joke told up to 7 days ago, not in the future nor older', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const at = (jokeDate: string) =>
      giveBaton(h.state, alex, { targetId: sam, quote: 'abc', jokeDate }, h.ctx);
    expect(at('2026-09-29').ok).toBe(true);
    expect(at('2026-09-28')).toMatchObject({ error: { code: 'EXPIRED' } });
    expect(at('2026-10-07')).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(at('2026-02-30')).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(at('06/10/2026')).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('dedupes witnesses, caps them and refuses the author as witness', () => {
    const h = team('Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo', 'Max', 'Eli');
    const [alex, sam, camille, ...others] = h.ids as [string, string, string, ...string[]];
    const ok = giveBaton(
      h.state,
      alex,
      { targetId: sam, quote: 'abc', witnesses: [camille, camille] },
      h.ctx,
    );
    expect(ok.ok && (ok.value[0] as BatonGiven).data.witnesses).toEqual([camille]);
    expect(
      giveBaton(h.state, alex, { targetId: sam, quote: 'abc', witnesses: [sam] }, h.ctx),
    ).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(
      giveBaton(
        h.state,
        alex,
        { targetId: sam, quote: 'abc', witnesses: [camille, ...others] },
        h.ctx,
      ),
    ).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('limits a giver to 5 bâtons a day, all targets together', () => {
    const h = team('Alex', 'A', 'B', 'C', 'D');
    const [alex, ...targets] = h.ids as [string, ...string[]];
    for (const target of targets) give(h, alex, target);
    give(h, alex, targets[0]!);
    expect(
      giveBaton(h.state, alex, { targetId: targets[1]!, quote: 'encore' }, h.ctx),
    ).toMatchObject({ error: { code: 'QUOTA' } });
  });

  it('limits a giver to 2 bâtons a day on the same target', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    give(h, alex, sam);
    give(h, alex, sam);
    expect(giveBaton(h.state, alex, { targetId: sam, quote: 'encore' }, h.ctx)).toMatchObject({
      error: { code: 'QUOTA' },
    });
  });

  it('caps a target at 3 bâtons a day, all givers together', () => {
    const h = team('Sam', 'A', 'B', 'C', 'D');
    const [sam, a, b, c, d] = h.ids as [string, string, string, string, string];
    give(h, a, sam);
    give(h, b, sam);
    give(h, c, sam);
    expect(giveBaton(h.state, d, { targetId: sam, quote: 'encore' }, h.ctx)).toMatchObject({
      error: { code: 'QUOTA' },
    });
  });

  it('resets the daily limits the next UTC day', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    give(h, alex, sam);
    give(h, alex, sam);
    h.ctx.advance(DAY);
    expect(giveBaton(h.state, alex, { targetId: sam, quote: 'demain' }, h.ctx).ok).toBe(true);
  });

  it('allows self-reporting twice a day, outside the giver quota', () => {
    const h = team('Alex', 'A', 'B', 'C', 'D', 'E');
    const [alex, ...others] = h.ids as [string, ...string[]];
    give(h, alex, alex);
    give(h, alex, alex);
    expect(giveBaton(h.state, alex, { targetId: alex, quote: 'encore' }, h.ctx)).toMatchObject({
      error: { code: 'QUOTA' },
    });
    h.ctx.advance(DAY);
    give(h, alex, alex);
    for (const other of others) give(h, alex, other);
    expect(h.state.batons.size).toBe(8);
  });

  it('does not count undone bâtons in the quotas', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const first = give(h, alex, sam);
    h.run(undoBaton(h.state, alex, first, h.ctx));
    give(h, alex, sam);
    expect(giveBaton(h.state, alex, { targetId: sam, quote: 'encore' }, h.ctx).ok).toBe(true);
  });
});

describe('undoBaton', () => {
  it('lets the giver undo within 60 seconds and keeps the bâton in the log', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const id = give(h, alex, sam);
    h.ctx.advance(RULES.undoWindowMs);
    const [event] = h.run(undoBaton(h.state, alex, id, h.ctx));
    expect(event).toMatchObject({ type: 'BatonUndone', data: { batonId: id } });
    expect(h.state.batons.get(id)?.status).toBe('undone');
    expect(h.log.map((e) => e.type)).toContain('BatonGiven');
  });

  it('refuses after the window, for someone else, or twice', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const late = give(h, alex, sam);
    h.ctx.advance(RULES.undoWindowMs + 1);
    expect(undoBaton(h.state, alex, late, h.ctx)).toMatchObject({ error: { code: 'EXPIRED' } });

    const fresh = give(h, alex, sam);
    expect(undoBaton(h.state, sam, fresh, h.ctx)).toMatchObject({ error: { code: 'FORBIDDEN' } });
    h.run(undoBaton(h.state, alex, fresh, h.ctx));
    expect(undoBaton(h.state, alex, fresh, h.ctx)).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(undoBaton(h.state, alex, 'nope', h.ctx)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('rateJoke', () => {
  it('records a first rating, then a change, and ignores the same value', () => {
    const h = team('Alex', 'Sam', 'Camille');
    const [alex, sam, camille] = h.ids as [string, string, string];
    const id = give(h, alex, sam);
    // schemaVersion 2: 5 is the best joke (docs/adr/0009).
    expect(h.run(rateJoke(h.state, camille, id, 4, h.ctx))[0]).toMatchObject({
      type: 'JokeRated',
      schemaVersion: 2,
      data: { value: 4 },
    });
    expect(h.run(rateJoke(h.state, camille, id, 2, h.ctx))[0]).toMatchObject({
      type: 'RatingChanged',
      schemaVersion: 2,
      data: { value: 2, previous: 4 },
    });
    expect(rateJoke(h.state, camille, id, 2, h.ctx)).toEqual({ ok: true, value: [] });
    expect(h.state.batons.get(id)?.ratings.get(camille)).toBe(2);
  });

  it('lets the giver rate the joke they reported (#67)', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const id = give(h, alex, sam);
    expect(rateJoke(h.state, alex, id, 4, h.ctx)).toMatchObject({
      ok: true,
      value: [{ type: 'JokeRated', data: { raterId: alex, value: 4 } }],
    });
  });

  it('refuses the author, even when they reported themselves', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const id = give(h, alex, sam);
    const self = give(h, sam, sam);
    expect(rateJoke(h.state, sam, id, 5, h.ctx)).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(rateJoke(h.state, sam, self, 5, h.ctx)).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('refuses bad values and unknown raters', () => {
    const h = team('Alex', 'Sam', 'Camille');
    const [alex, sam, camille] = h.ids as [string, string, string];
    const id = give(h, alex, sam);
    for (const value of [0, 6, 2.5, '3', null]) {
      expect(rateJoke(h.state, camille, id, value, h.ctx)).toMatchObject({
        error: { code: 'VALIDATION' },
      });
    }
    expect(rateJoke(h.state, 'ghost', id, 3, h.ctx)).toMatchObject({
      error: { code: 'UNKNOWN_MEMBER' },
    });
  });

  it('closes the vote after 30 days and refuses undone bâtons', () => {
    const h = team('Alex', 'Sam', 'Camille');
    const [alex, sam, camille] = h.ids as [string, string, string];
    const old = give(h, alex, sam);
    const undone = give(h, alex, sam);
    h.run(undoBaton(h.state, alex, undone, h.ctx));
    expect(rateJoke(h.state, camille, undone, 3, h.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    h.ctx.advance(RULES.ratingWindowMs + 1);
    expect(rateJoke(h.state, camille, old, 3, h.ctx)).toMatchObject({
      error: { code: 'EXPIRED' },
    });
  });
});

describe('giveStar (#56)', () => {
  it('records who got the star, who gave it and why', () => {
    const h = team('Alex', 'Olivier');
    const [alex, olivier] = h.ids as [string, string];
    const result = giveStar(
      h.state,
      alex,
      { targetId: olivier, reason: '  Le cluster de test a tourné tout le week-end  ' },
      h.ctx,
    );
    expect(result.ok && result.value[0]).toMatchObject({
      type: 'StarGiven',
      actorId: alex,
      data: {
        targetId: olivier,
        giverId: alex,
        reason: 'Le cluster de test a tourné tout le week-end',
      },
    });
  });

  it('lets a member own up to their own blunder', () => {
    const h = team('Alex');
    const [alex] = h.ids as [string];
    expect(giveStar(h.state, alex, { targetId: alex, reason: 'Bug en prod' }, h.ctx).ok).toBe(true);
  });

  it('refuses an unknown giver or target, and a reason too short or too long', () => {
    const h = team('Alex', 'Olivier');
    const [alex, olivier] = h.ids as [string, string];
    const star = (giver: string, targetId: string, reason: string) =>
      giveStar(h.state, giver, { targetId, reason }, h.ctx);
    expect(star('nobody', olivier, 'Bug en prod')).toMatchObject({
      error: { code: 'UNKNOWN_MEMBER' },
    });
    expect(star(alex, 'nobody', 'Bug en prod')).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(star(alex, olivier, ' a ')).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(star(alex, olivier, 'x'.repeat(RULES.starReasonMax + 1))).toMatchObject({
      error: { code: 'VALIDATION' },
    });
  });
});

describe('undoStar', () => {
  function starred() {
    const h = team('Alex', 'Olivier', 'Sam');
    const [alex, olivier] = h.ids as [string, string, string];
    const [event] = h.run(
      giveStar(h.state, alex, { targetId: olivier, reason: 'Bug en prod' }, h.ctx),
    );
    return { ...h, starId: (event as StarGiven).data.starId };
  }

  it('lets the giver take it back within the undo window', () => {
    const h = starred();
    const [alex] = h.ids as [string];
    h.ctx.advance(RULES.undoWindowMs);
    h.run(undoStar(h.state, alex, h.starId, h.ctx));
    expect(h.state.stars.get(h.starId)?.status).toBe('undone');
    expect(undoStar(h.state, alex, h.starId, h.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
  });

  it('refuses anyone else, and after the window', () => {
    const h = starred();
    const [alex, olivier] = h.ids as [string, string];
    expect(undoStar(h.state, olivier, h.starId, h.ctx)).toMatchObject({
      error: { code: 'FORBIDDEN' },
    });
    h.ctx.advance(RULES.undoWindowMs + 1);
    expect(undoStar(h.state, alex, h.starId, h.ctx)).toMatchObject({ error: { code: 'EXPIRED' } });
    expect(undoStar(h.state, alex, 'nope', h.ctx)).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});

describe('editJoke', () => {
  it('lets the author and the giver fix the joke and its context for a day', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const id = give(h, alex, sam, 'Une blage');
    const byGiver = editJoke(
      h.state,
      alex,
      id,
      { quote: '  Une blague  ', context: ' Daily ' },
      h.ctx,
    );
    expect(byGiver).toMatchObject({
      ok: true,
      value: [
        {
          type: 'JokeEdited',
          actorId: alex,
          data: { batonId: id, quote: 'Une blague', context: 'Daily' },
        },
      ],
    });
    h.run(byGiver as never);
    h.ctx.advance(RULES.editWindowMs);
    expect(editJoke(h.state, sam, id, { quote: 'Une blague, mot pour mot' }, h.ctx).ok).toBe(true);
  });

  it('refuses anyone else, after a day, an undone bâton and a bad text', () => {
    const h = team('Alex', 'Sam', 'Lou');
    const [alex, sam, lou] = h.ids as [string, string, string];
    const id = give(h, alex, sam);
    expect(editJoke(h.state, lou, id, { quote: 'Une autre' }, h.ctx)).toMatchObject({
      error: { code: 'FORBIDDEN' },
    });
    expect(editJoke(h.state, alex, id, { quote: 'a' }, h.ctx)).toMatchObject({
      error: { code: 'VALIDATION' },
    });
    expect(
      editJoke(
        h.state,
        alex,
        id,
        { quote: 'Une blague', context: 'x'.repeat(RULES.contextMax + 1) },
        h.ctx,
      ),
    ).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(editJoke(h.state, alex, 'nope', { quote: 'Une autre' }, h.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    h.ctx.advance(RULES.editWindowMs + 1);
    expect(editJoke(h.state, alex, id, { quote: 'Une autre' }, h.ctx)).toMatchObject({
      error: { code: 'EXPIRED' },
    });
    const undone = give(h, alex, sam, 'oups');
    h.run(undoBaton(h.state, alex, undone, h.ctx));
    expect(editJoke(h.state, alex, undone, { quote: 'Une autre' }, h.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
  });

  it('records nothing when the text does not change', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const id = give(h, alex, sam, 'Une blague');
    expect(editJoke(h.state, alex, id, { quote: ' Une blague ', context: '' }, h.ctx)).toEqual({
      ok: true,
      value: [],
    });
  });
});

describe('a joke told together (#96)', () => {
  it('gives one bâton to several authors, the first one named leading', () => {
    const h = team('Alex', 'Sam', 'Lou');
    const [alex, sam, lou] = h.ids as [string, string, string];
    const result = giveBaton(
      h.state,
      alex,
      { targetId: sam, coAuthorIds: [lou, sam, lou], quote: 'Une blague à deux' },
      h.ctx,
    );
    expect(result.ok && result.value[0]).toMatchObject({
      type: 'BatonGiven',
      data: { targetId: sam, coAuthorIds: [lou], quote: 'Une blague à deux' },
    });
  });

  it('keeps the old event shape for one author', () => {
    const h = team('Alex', 'Sam');
    const [alex, sam] = h.ids as [string, string];
    const result = giveBaton(
      h.state,
      alex,
      { targetId: sam, quote: 'Seul', coAuthorIds: [] },
      h.ctx,
    );
    expect(result.ok && (result.value[0] as BatonGiven).data).not.toHaveProperty('coAuthorIds');
  });

  it('refuses an unknown author, too many authors and an author as witness', () => {
    const h = team('Alex', 'Sam', 'Lou', 'Max', 'Noé', 'Jo', 'Camille');
    const [alex, sam, lou, max, noe, jo, camille] = h.ids as string[] as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const give = (coAuthorIds: string[], witnesses: string[] = []) =>
      giveBaton(
        h.state,
        alex,
        { targetId: sam, coAuthorIds, witnesses, quote: 'À plusieurs' },
        h.ctx,
      );
    expect(give(['nobody'])).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(give([lou, max, noe, jo, camille])).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(give([lou], [lou])).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('checks the daily limits for each author, by name', () => {
    const h = team('Alex', 'Sam', 'Lou', 'Max', 'Noé');
    const [alex, sam, lou, max, noe] = h.ids as [string, string, string, string, string];
    for (const giver of [max, noe, sam]) {
      h.run(giveBaton(h.state, giver, { targetId: lou, quote: 'Encore Lou' }, h.ctx));
    }
    expect(
      giveBaton(h.state, alex, { targetId: sam, coAuthorIds: [lou], quote: 'Ensemble' }, h.ctx),
    ).toMatchObject({ error: { code: 'QUOTA', message: expect.stringContaining('Lou') } });
  });

  it('lets no author rate it, and any author or the giver fix or hide it', () => {
    const h = team('Alex', 'Sam', 'Lou', 'Max');
    const [alex, sam, lou, max] = h.ids as [string, string, string, string];
    const [e] = h.run(
      giveBaton(h.state, alex, { targetId: sam, coAuthorIds: [lou], quote: 'À deux' }, h.ctx),
    );
    const id = (e as BatonGiven).data.batonId;
    expect(rateJoke(h.state, lou, id, 4, h.ctx)).toMatchObject({ error: { code: 'FORBIDDEN' } });
    expect(rateJoke(h.state, max, id, 4, h.ctx).ok).toBe(true);
    expect(editJoke(h.state, lou, id, { quote: 'À deux, corrigée' }, h.ctx).ok).toBe(true);
  });
});

describe('the same joke given twice (#101)', () => {
  it('refuses a bâton for someone who just got one, unless the form showed it', () => {
    const h = team('Alex', 'Sam', 'Lou');
    const [alex, sam, lou] = h.ids as [string, string, string];
    const first = give(h, alex, sam, 'Une blague de Sam');
    h.ctx.advance(30_000); // Alex can still undo it: it counts already.

    const blind = giveBaton(
      h.state,
      lou,
      { targetId: sam, quote: 'La même, autrement dite', shownRecent: [] },
      h.ctx,
    );
    expect(blind).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE', message: expect.stringContaining('Sam') },
    });

    const told = giveBaton(
      h.state,
      lou,
      { targetId: sam, quote: 'Une autre blague', shownRecent: [first] },
      h.ctx,
    );
    expect(told.ok).toBe(true);
  });

  it('checks every author of a joke told together, and only the recent window', () => {
    const h = team('Alex', 'Sam', 'Lou', 'Max');
    const [alex, sam, lou, max] = h.ids as [string, string, string, string];
    give(h, alex, sam);
    const together = { targetId: max, coAuthorIds: [sam], quote: 'À deux voix', shownRecent: [] };
    expect(giveBaton(h.state, lou, together, h.ctx)).toMatchObject({
      error: { code: 'DUPLICATE' },
    });

    h.ctx.advance(RULES.duplicateWindowMs + 1);
    expect(giveBaton(h.state, lou, together, h.ctx).ok).toBe(true);
  });

  it('ignores undone bâtons and clients that do not say what they showed', () => {
    const h = team('Alex', 'Sam', 'Lou');
    const [alex, sam, lou] = h.ids as [string, string, string];
    give(h, alex, sam);
    expect(giveBaton(h.state, lou, { targetId: sam, quote: 'Sans formulaire' }, h.ctx).ok).toBe(
      true,
    );

    const h2 = team('Alex', 'Sam', 'Lou');
    const [a2, s2, l2] = h2.ids as [string, string, string];
    const undone = give(h2, a2, s2);
    h2.run(undoBaton(h2.state, a2, undone, h2.ctx));
    expect(
      giveBaton(h2.state, l2, { targetId: s2, quote: 'Après annulation', shownRecent: [] }, h2.ctx)
        .ok,
    ).toBe(true);
  });
});
