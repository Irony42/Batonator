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
import type { BatonGiven, MemberJoined, Rating, StarGiven } from './events.ts';
import { listMembers } from './members.ts';
import { board, feed, jokesToRate, jokeView, memberProfile } from './queries.ts';
import { bayesianScore, top } from './ratings.ts';
import { starFeed, starView } from './starViews.ts';
import { DAY, RULES } from './rules.ts';
import { harness } from './testing.ts';

function setup(names = ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo', 'Max']) {
  const h = harness();
  const ids: Record<string, string> = {};
  for (const displayName of names) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, quote = 'Une blague', jokeDate?: string) => {
    const [e] = h.run(
      giveBaton(h.state, id(giver), { targetId: id(target), quote, jokeDate }, h.ctx),
    );
    return (e as BatonGiven).data.batonId;
  };
  const rate = (rater: string, batonId: string, value: Rating) =>
    h.run(rateJoke(h.state, id(rater), batonId, value, h.ctx));
  return { ...h, id, give, rate };
}

describe('board', () => {
  it('counts active bâtons received and given, sorted by received then name', () => {
    const s = setup(['Alex', 'Sam', 'Camille']);
    s.give('Alex', 'Sam');
    s.give('Camille', 'Sam');
    s.give('Sam', 'Sam');
    s.give('Sam', 'Alex');
    const undone = s.give('Alex', 'Camille');
    s.run(undoBaton(s.state, s.id('Alex'), undone, s.ctx));

    const rows = board(s.state).map((r) => [
      r.member.displayName,
      r.received,
      r.given,
      r.selfReported,
    ]);
    expect(rows).toEqual([
      ['Sam', 3, 1, 1],
      ['Alex', 1, 1, 0],
      ['Camille', 0, 1, 0],
    ]);
  });

  it('lists members alphabetically, French collation', () => {
    const s = setup(['Zoé', 'élodie', 'Bruno']);
    expect(listMembers(s.state).map((m) => m.displayName)).toEqual(['Bruno', 'élodie', 'Zoé']);
  });
});

describe('memberProfile', () => {
  it('lists the active jokes a member told, newest first, with their counters', () => {
    const s = setup();
    const old = s.give('Alex', 'Sam', 'la vieille');
    s.ctx.advance(1000);
    const recent = s.give('Camille', 'Sam', 'la récente');
    s.ctx.advance(1000);
    const self = s.give('Sam', 'Sam', 'je me dénonce');
    s.ctx.advance(DAY); // Sam reached the 3-a-day cap
    const undone = s.give('Noé', 'Sam', 'annulée');
    s.run(undoBaton(s.state, s.id('Noé'), undone, s.ctx));
    s.give('Sam', 'Alex', 'pas une blague de Sam');

    const profile = memberProfile(s.state, s.id('Sam'), s.id('Lou'));
    expect(profile).toMatchObject({
      member: { displayName: 'Sam' },
      received: 3,
      given: 1,
      selfReported: 1,
    });
    expect(profile?.jokes.map((j) => j.id)).toEqual([self, recent, old]);
    expect(profile?.jokes[0]).toMatchObject({
      giver: { displayName: 'Sam' },
      quote: 'je me dénonce',
    });
  });

  it('shows the viewer’s own rating, and the average only once they voted', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.rate('Camille', id, 4);
    s.rate('Noé', id, 2);

    const [unvoted] = memberProfile(s.state, s.id('Sam'), s.id('Lou'))!.jokes;
    expect(unvoted).toMatchObject({ ratingCount: 2, myRating: null, average: null });
    const [voted] = memberProfile(s.state, s.id('Sam'), s.id('Noé'))!.jokes;
    expect(voted).toMatchObject({ myRating: 2, average: 3 });
    const [asAuthor] = memberProfile(s.state, s.id('Sam'), s.id('Sam'))!.jokes;
    expect(asAuthor).toMatchObject({ myRating: null, average: 3 });
  });

  it('returns null for an unknown member and an empty list for a quiet one', () => {
    const s = setup();
    expect(memberProfile(s.state, 'ghost', null)).toBeNull();
    expect(memberProfile(s.state, s.id('Jo'), null)).toMatchObject({ received: 0, jokes: [] });
  });
});

describe('feed', () => {
  it('shows active bâtons, newest first, with a limit', () => {
    const s = setup();
    const first = s.give('Alex', 'Sam', 'premier');
    s.ctx.advance(1000);
    const second = s.give('Camille', 'Sam', 'second');
    s.ctx.advance(1000);
    const undone = s.give('Noé', 'Sam', 'annulé');
    s.run(undoBaton(s.state, s.id('Noé'), undone, s.ctx));
    expect(feed(s.state, null).map((f) => f.id)).toEqual([second, first]);
    expect(feed(s.state, null, 1).map((f) => f.quote)).toEqual(['second']);
  });
});

describe('jokesToRate', () => {
  it('lists the newest jokes the viewer may rate and has not rated yet', () => {
    const s = setup();
    const old = s.give('Alex', 'Sam', 'vieille');
    s.ctx.advance(RULES.ratingWindowMs + DAY);
    const rated = s.give('Alex', 'Sam', 'déjà notée');
    s.rate('Lou', rated, 3);
    s.ctx.advance(1000);
    // Lou gave it: since #67 the giver may rate it too.
    const givenByLou = s.give('Lou', 'Sam', 'donnée par Lou');
    s.give('Alex', 'Lou', 'racontée par Lou');
    s.ctx.advance(1000);
    const first = s.give('Alex', 'Max', 'à noter 1');
    s.ctx.advance(1000);
    const second = s.give('Camille', 'Jo', 'à noter 2');
    const undone = s.give('Noé', 'Jo', 'annulée');
    s.run(undoBaton(s.state, s.id('Noé'), undone, s.ctx));

    const ids = jokesToRate(s.state, s.id('Lou'), s.ctx.now).map((j) => j.id);
    expect(ids).toEqual([second, first, givenByLou]);
    expect(ids).not.toContain(old);
    expect(jokesToRate(s.state, s.id('Lou'), s.ctx.now, 1)).toHaveLength(1);
  });
});

describe('jokeView', () => {
  it('hides the ratings until the viewer has voted', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.rate('Camille', id, 4);
    const before = jokeView(s.state, id, s.id('Noé'), s.ctx.now);
    expect(before).toMatchObject({ myRating: null, ratings: null, score: null, cannotRate: null });
    s.rate('Noé', id, 2);
    const after = jokeView(s.state, id, s.id('Noé'), s.ctx.now);
    expect(after?.ratings).toEqual({ count: 2, average: 3, histogram: [0, 1, 0, 1, 0] });
    expect(after?.myRating).toBe(2);
  });

  it('shows the ratings to the author, who cannot vote', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.rate('Camille', id, 5);
    const view = jokeView(s.state, id, s.id('Sam'), s.ctx.now);
    expect(view?.ratings?.count).toBe(1);
    expect(view?.cannotRate).toMatch(/note/);
  });

  it('lets the giver vote, and hides the ratings from them until they did (#67)', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.rate('Camille', id, 5);
    const before = jokeView(s.state, id, s.id('Alex'), s.ctx.now);
    expect(before).toMatchObject({ cannotRate: null, ratings: null, score: null });
    expect(jokesToRate(s.state, s.id('Alex'), s.ctx.now).map((j) => j.id)).toEqual([id]);
    s.rate('Alex', id, 3);
    expect(jokeView(s.state, id, s.id('Alex'), s.ctx.now)?.ratings?.count).toBe(2);
  });

  it('tells an anonymous viewer to pick an identity, and returns null for unknown ids', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    expect(jokeView(s.state, id, null, s.ctx.now)?.cannotRate).toMatch(/Choisis/);
    expect(jokeView(s.state, 'nope', null, s.ctx.now)).toBeNull();
  });

  it('gives the giver the time left to undo', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.ctx.advance(20_000);
    expect(jokeView(s.state, id, s.id('Alex'), s.ctx.now)?.undoMsLeft).toBe(40_000);
    expect(jokeView(s.state, id, s.id('Sam'), s.ctx.now)?.undoMsLeft).toBe(0);
    s.ctx.advance(RULES.undoWindowMs);
    expect(jokeView(s.state, id, s.id('Alex'), s.ctx.now)?.undoMsLeft).toBe(0);
  });
});

describe('bayesianScore', () => {
  it('pulls a joke with few votes toward the prior', () => {
    expect(bayesianScore({ count: 0, average: null })).toBe(RULES.bayesC);
    expect(bayesianScore({ count: 1, average: 5 })).toBeCloseTo(3.5);
    expect(bayesianScore({ count: 12, average: 3.9 })).toBeCloseTo(3.72);
    expect(bayesianScore({ count: 1, average: 5 })).toBeLessThan(
      bayesianScore({ count: 12, average: 3.9 }),
    );
  });
});

describe('top', () => {
  function rateMany(s: ReturnType<typeof setup>, id: string, values: Rating[]) {
    const raters = ['Camille', 'Noé', 'Lou', 'Jo', 'Max'];
    values.forEach((value, i) => s.rate(raters[i]!, id, value));
  }

  it('ranks the best jokes by Bayesian score and needs at least 4 votes', () => {
    const s = setup();
    const funny = s.give('Alex', 'Sam', 'drôle');
    const awful = s.give('Sam', 'Alex', 'nulle');
    const few = s.give('Alex', 'Sam', 'trop peu de votes');
    rateMany(s, funny, [5, 5, 5, 4, 5]);
    rateMany(s, awful, [2, 1, 2, 2]);
    rateMany(s, few, [5, 5, 5]);

    const entries = top(s.state, 'all', s.ctx.now, 'best');
    expect(entries.map((e) => e.quote)).toEqual(['drôle', 'nulle']);
    expect(entries[0]).toMatchObject({ rank: 1, votes: 5, average: 4.8, label: 'Pas mal' });
    expect(entries[0]!.score).toBeCloseTo((5 / 8) * 4.8 + (3 / 8) * 3);
  });

  it('ranks the worst jokes first in the other Top 10: lowest score wins', () => {
    const s = setup();
    const funny = s.give('Alex', 'Sam', 'drôle');
    const awful = s.give('Sam', 'Alex', 'nulle');
    const few = s.give('Alex', 'Sam', 'trop peu de votes');
    rateMany(s, funny, [5, 5, 5, 4, 5]);
    rateMany(s, awful, [1, 1, 2, 1, 1]);
    rateMany(s, few, [1, 1, 1]);

    const entries = top(s.state, 'all', s.ctx.now, 'worst');
    expect(entries.map((e) => e.quote)).toEqual(['nulle', 'drôle']);
    expect(entries[0]).toMatchObject({ rank: 1, votes: 5, average: 1.2, label: 'Pourrie' });
    expect(entries[0]!.score).toBeCloseTo((5 / 8) * 1.2 + (3 / 8) * 3);
  });

  it('breaks ties on votes, then on the most recent joke', () => {
    const s = setup();
    const older = s.give('Alex', 'Sam', 'ancienne', '2026-10-01');
    const newer = s.give('Sam', 'Alex', 'récente', '2026-10-05');
    const moreVotes = s.give('Noé', 'Lou', 'plus de votes', '2026-09-30');
    rateMany(s, older, [3, 3, 3, 3]);
    rateMany(s, newer, [3, 3, 3, 3]);
    s.rate('Alex', moreVotes, 3);
    s.rate('Sam', moreVotes, 3);
    s.rate('Camille', moreVotes, 3);
    s.rate('Jo', moreVotes, 3);
    s.rate('Max', moreVotes, 3);
    for (const kind of ['worst', 'best'] as const) {
      expect(top(s.state, 'all', s.ctx.now, kind).map((e) => e.quote)).toEqual([
        'plus de votes',
        'récente',
        'ancienne',
      ]);
    }
  });

  it('filters by period on the joke date and ignores undone bâtons', () => {
    const s = setup();
    const lastYear = s.give('Alex', 'Sam', 'l’an dernier');
    s.state.batons.get(lastYear)!.jokeDate = '2025-12-31';
    const lastMonth = s.give('Alex', 'Sam', 'le mois dernier', '2026-09-30');
    const thisWeek = s.give('Sam', 'Alex', 'cette semaine', '2026-10-01');
    const undone = s.give('Max', 'Alex', 'annulée');
    for (const id of [lastYear, lastMonth, thisWeek, undone]) rateMany(s, id, [4, 4, 4, 4]);
    s.run(undoBaton(s.state, s.id('Max'), undone, s.ctx));

    const quotes = (period: 'week' | 'month' | 'year' | 'all') =>
      top(s.state, period, s.ctx.now, 'best')
        .map((e) => e.quote)
        .sort();
    expect(quotes('week')).toEqual(['cette semaine', 'le mois dernier']);
    expect(quotes('month')).toEqual(['cette semaine']);
    expect(quotes('year')).toEqual(['cette semaine', 'le mois dernier']);
    expect(quotes('all')).toHaveLength(3);
  });

  it('keeps 10 entries at most', () => {
    const s = setup();
    for (let day = 0; day < 12; day += 1) {
      const id = s.give('Alex', 'Sam', `blague ${day}`);
      rateMany(s, id, [4, 4, 4, 4]);
      s.ctx.advance(DAY);
    }
    expect(top(s.state, 'all', s.ctx.now, 'worst')).toHaveLength(RULES.topSize);
    expect(top(s.state, 'all', s.ctx.now, 'best')).toHaveLength(RULES.topSize);
  });
});

describe('stars (#56)', () => {
  function starred() {
    const s = setup(['Alex', 'Sam', 'Olivier']);
    const star = (giver: string, target: string, reason: string) => {
      const [e] = s.run(giveStar(s.state, s.id(giver), { targetId: s.id(target), reason }, s.ctx));
      s.ctx.advance(1_000);
      return (e as StarGiven).data.starId;
    };
    return { ...s, star };
  }

  it('counts active stars on the board, apart from bâtons', () => {
    const s = starred();
    s.star('Alex', 'Olivier', 'Bug en prod');
    s.star('Sam', 'Olivier', 'Cluster oublié');
    const undone = s.star('Alex', 'Sam', 'Mauvaise branche');
    s.run(undoStar(s.state, s.id('Alex'), undone, s.ctx));
    const row = (name: string) => board(s.state).find((r) => r.member.displayName === name)!;
    expect(row('Olivier')).toMatchObject({ stars: 2, received: 0 });
    expect(row('Sam')).toMatchObject({ stars: 0 });
  });

  it('lists the newest active stars with their reason', () => {
    const s = starred();
    s.star('Alex', 'Olivier', 'Bug en prod');
    s.star('Sam', 'Alex', 'Cluster oublié');
    expect(
      starFeed(s.state).map((x) => [x.target.displayName, x.reason, x.giver.displayName]),
    ).toEqual([
      ['Alex', 'Cluster oublié', 'Sam'],
      ['Olivier', 'Bug en prod', 'Alex'],
    ]);
    expect(starFeed(s.state, 1)).toHaveLength(1);
  });

  it('shows a member their stars, and the giver how long they can undo', () => {
    const s = starred();
    const id = s.star('Alex', 'Olivier', 'Bug en prod');
    expect(memberProfile(s.state, s.id('Olivier'), null)!.starsReceived).toMatchObject([
      { id, reason: 'Bug en prod', giver: { displayName: 'Alex' } },
    ]);
    expect(starView(s.state, id, s.id('Alex'), s.ctx.now)!.undoMsLeft).toBe(
      RULES.undoWindowMs - 1_000,
    );
    expect(starView(s.state, id, s.id('Sam'), s.ctx.now)!.undoMsLeft).toBe(0);
    expect(starView(s.state, 'nope', null, s.ctx.now)).toBeNull();
  });
});

describe('edited jokes', () => {
  it('shows the new text everywhere, says it was edited, and keeps the votes', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam', 'Une blage');
    s.rate('Lou', id, 4);
    s.ctx.advance(60_000);
    s.run(editJoke(s.state, s.id('Sam'), id, { quote: 'Une blague' }, s.ctx));
    const view = jokeView(s.state, id, s.id('Lou'), s.ctx.now);
    expect(view).toMatchObject({
      quote: 'Une blague',
      editedAt: s.ctx.now.toISOString(),
      myRating: 4,
    });
    expect(feed(s.state, s.id('Lou')).find((j) => j.id === id)?.quote).toBe('Une blague');
  });

  it('tells the author and the giver how long they can still edit, nobody else', () => {
    const s = setup();
    const id = s.give('Alex', 'Sam');
    s.ctx.advance(3_600_000);
    const left = RULES.editWindowMs - 3_600_000;
    expect(jokeView(s.state, id, s.id('Alex'), s.ctx.now)).toMatchObject({
      editMsLeft: left,
      editedAt: null,
    });
    expect(jokeView(s.state, id, s.id('Sam'), s.ctx.now)?.editMsLeft).toBe(left);
    expect(jokeView(s.state, id, s.id('Lou'), s.ctx.now)?.editMsLeft).toBe(0);
    s.ctx.advance(RULES.editWindowMs);
    expect(jokeView(s.state, id, s.id('Alex'), s.ctx.now)?.editMsLeft).toBe(0);
  });
});

describe('context before the joke', () => {
  it('comes with the joke in the feed, a member page and the Top 10', () => {
    const s = setup();
    const [e] = s.run(
      giveBaton(
        s.state,
        s.id('Alex'),
        {
          targetId: s.id('Sam'),
          quote: 'Oh oui, sûrement un problème de batt-riz',
          context: 'À propos de mettre le PC dans du riz pour un problème de batterie',
        },
        s.ctx,
      ),
    );
    const id = (e as BatonGiven).data.batonId;
    const plain = s.give('Alex', 'Lou', 'Sans contexte');
    for (const rater of ['Camille', 'Noé', 'Lou', 'Jo']) s.rate(rater, id, 4);
    const context = 'À propos de mettre le PC dans du riz pour un problème de batterie';
    const items = feed(s.state, s.id('Max'));
    expect(items.find((j) => j.id === id)?.context).toBe(context);
    expect(items.find((j) => j.id === plain)?.context).toBe('');
    expect(memberProfile(s.state, s.id('Sam'), s.id('Max'))!.jokes[0]?.context).toBe(context);
    expect(top(s.state, 'all', s.ctx.now, 'best')[0]).toMatchObject({ id, context });
  });
});

describe('a joke told together (#96)', () => {
  function together() {
    const s = setup();
    const [e] = s.run(
      giveBaton(
        s.state,
        s.id('Alex'),
        { targetId: s.id('Sam'), coAuthorIds: [s.id('Lou')], quote: 'Le batt-riz, à deux voix' },
        s.ctx,
      ),
    );
    return { ...s, batonId: (e as BatonGiven).data.batonId };
  }

  it('counts a bâton for each author, and one given for the giver', () => {
    const s = together();
    const row = (name: string) => board(s.state).find((r) => r.member.displayName === name)!;
    expect(row('Sam').received).toBe(1);
    expect(row('Lou').received).toBe(1);
    expect(row('Alex').given).toBe(1);
  });

  it('shows one joke with all its authors, on each author page', () => {
    const s = together();
    const item = feed(s.state, s.id('Max')).find((j) => j.id === s.batonId)!;
    expect(item).toMatchObject({
      target: { displayName: 'Sam' },
      coAuthors: [{ displayName: 'Lou' }],
    });
    expect(memberProfile(s.state, s.id('Lou'), null)!.jokes.map((j) => j.id)).toEqual([s.batonId]);
    expect(jokeView(s.state, s.batonId, s.id('Lou'), s.ctx.now)?.cannotRate).toMatch(/propre/);
  });
});
