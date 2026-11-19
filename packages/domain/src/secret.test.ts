import { describe, expect, it } from 'vitest';
import {
  giveBaton,
  giveStar,
  hideJoke,
  joinMember,
  rateJoke,
  revealJoke,
  undoBaton,
} from './commands.ts';
import type { BatonGiven, MemberJoined, Rating } from './events.ts';
import { exportRows } from './exports.ts';
import { board, feed, jokesToRate, jokeView, memberProfile } from './queries.ts';
import { TOP_KINDS, TOP_PERIODS, top } from './ratings.ts';
import { availableRewinds, parseRewindKey, rewind } from './rewind.ts';
import { DAY } from './rules.ts';
import { replay } from './state.ts';
import { jokeCalendar } from './calendar.ts';
import { timeStats } from './stats.ts';
import { starFeed } from './starViews.ts';
import { harness } from './testing.ts';

// A secret joke (#83): the bâton counts, but only its author, its giver and the witnesses read it.
// Nobody rates it, and it stays out of the Top 10 and the Rewind.

const SECRET = 'SENTINELLE-blague-secrete';
const SECRET_CONTEXT = 'SENTINELLE-contexte-secret';

function setup() {
  const h = harness(new Date('2026-10-06T09:00:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo', 'Max']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, quote: string, extra = {}) => {
    const [e] = h.run(
      giveBaton(h.state, id(giver), { targetId: id(target), quote, ...extra }, h.ctx),
    );
    return (e as BatonGiven).data.batonId;
  };
  const rate = (rater: string, batonId: string, value: Rating) =>
    h.run(rateJoke(h.state, id(rater), batonId, value, h.ctx));
  const hide = (actor: string, batonId: string) =>
    h.run(hideJoke(h.state, id(actor), batonId, h.ctx));
  const reveal = (actor: string, batonId: string) =>
    h.run(revealJoke(h.state, id(actor), batonId, h.ctx));
  return { ...h, id, give, rate, hide, reveal };
}

/** Alex gives Sam a bâton for a borderline joke heard by Camille, rated by four people, then hidden. */
function hiddenJoke() {
  const s = setup();
  const batonId = s.give('Alex', 'Sam', SECRET, {
    context: SECRET_CONTEXT,
    witnesses: [s.id('Camille')],
  });
  for (const rater of ['Camille', 'Noé', 'Lou', 'Jo']) s.rate(rater, batonId, 5);
  s.hide('Sam', batonId);
  return { ...s, batonId };
}

describe('hideJoke / revealJoke', () => {
  it('lets the giver mark a joke secret when giving the bâton', () => {
    const s = setup();
    const events = s.run(
      giveBaton(
        s.state,
        s.id('Alex'),
        { targetId: s.id('Sam'), quote: SECRET, secret: true },
        s.ctx,
      ),
    );
    const batonId = (events[0] as BatonGiven).data.batonId;
    expect(events.map((e) => e.type)).toEqual(['BatonGiven', 'JokeHidden']);
    expect(events[1]).toMatchObject({ actorId: s.id('Alex'), data: { batonId } });
    expect(s.state.batons.get(batonId)?.hidden).toBe(true);
  });

  it('lets the author or the giver hide and reveal, and nobody else', () => {
    const s = setup();
    const batonId = s.give('Alex', 'Sam', SECRET, { witnesses: [s.id('Camille')] });

    for (const outsider of ['Camille', 'Noé']) {
      expect(hideJoke(s.state, s.id(outsider), batonId, s.ctx)).toMatchObject({
        ok: false,
        error: { code: 'FORBIDDEN' },
      });
    }
    expect(s.hide('Sam', batonId)).toMatchObject([{ type: 'JokeHidden', actorId: s.id('Sam') }]);
    expect(s.state.batons.get(batonId)?.hidden).toBe(true);
    expect(revealJoke(s.state, s.id('Camille'), batonId, s.ctx)).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN' },
    });
    // Revealing is not kept for whoever hid it: the giver may lift the author's secret.
    expect(s.reveal('Alex', batonId)).toMatchObject([{ type: 'JokeRevealed' }]);
    expect(s.state.batons.get(batonId)?.hidden).toBe(false);
  });

  it('records nothing when the joke already is in the asked state', () => {
    const s = setup();
    const batonId = s.give('Alex', 'Sam', SECRET);
    expect(s.reveal('Sam', batonId)).toEqual([]);
    s.hide('Alex', batonId);
    expect(s.hide('Sam', batonId)).toEqual([]);
  });

  it('refuses an unknown or undone bâton', () => {
    const s = setup();
    expect(hideJoke(s.state, s.id('Alex'), 'nope', s.ctx)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    const undone = s.give('Alex', 'Sam', SECRET);
    s.run(undoBaton(s.state, s.id('Alex'), undone, s.ctx));
    expect(hideJoke(s.state, s.id('Alex'), undone, s.ctx)).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
  });

  it('replays to the same state', () => {
    const s = hiddenJoke();
    expect(replay(s.log).batons.get(s.batonId)?.hidden).toBe(true);
    s.reveal('Alex', s.batonId);
    expect(replay(s.log).batons.get(s.batonId)?.hidden).toBe(false);
  });
});

describe('a secret joke is read only by its author, its giver and the witnesses', () => {
  it('shows the joke to them, and a secret without text to the others', () => {
    const s = hiddenJoke();
    for (const reader of ['Sam', 'Alex', 'Camille']) {
      const view = jokeView(s.state, s.batonId, s.id(reader), s.ctx.now)!;
      expect(view).toMatchObject({ secret: true, quote: SECRET, context: SECRET_CONTEXT });
    }
    for (const viewer of [s.id('Noé'), null]) {
      const view = jokeView(s.state, s.batonId, viewer, s.ctx.now)!;
      expect(view).toMatchObject({ secret: true, quote: null, context: null });
      expect(feed(s.state, viewer)[0]).toMatchObject({ secret: true, quote: null });
      expect(memberProfile(s.state, s.id('Sam'), viewer)!.jokes[0]).toMatchObject({
        secret: true,
        quote: null,
      });
    }
    expect(feed(s.state, s.id('Camille'))[0]).toMatchObject({ secret: true, quote: SECRET });
  });

  it('still counts the bâton', () => {
    const s = hiddenJoke();
    expect(board(s.state).find((r) => r.member.id === s.id('Sam'))?.received).toBe(1);
    expect(memberProfile(s.state, s.id('Sam'), s.id('Noé'))?.received).toBe(1);
  });

  it('exports the secret label instead of the joke and its context', () => {
    const s = hiddenJoke();
    expect(exportRows(s.state, s.id('Noé'))[0]).toMatchObject({
      quote: 'Blague classée secret défense 🤐',
      context: '',
      average: null,
    });
    expect(exportRows(s.state, s.id('Camille'))[0]).toMatchObject({
      quote: SECRET,
      context: SECRET_CONTEXT,
    });
  });

  it('never leaks the text through any read model', () => {
    const s = hiddenJoke();
    s.give('Noé', 'Lou', 'une blague publique');
    s.run(giveStar(s.state, s.id('Lou'), { targetId: s.id('Max'), reason: 'cluster' }, s.ctx));
    const outsider = s.id('Noé');
    const now = s.ctx.now;
    const views: unknown[] = [
      board(s.state),
      feed(s.state, outsider),
      jokesToRate(s.state, outsider, now),
      jokeView(s.state, s.batonId, outsider, now),
      jokeView(s.state, s.batonId, null, now),
      exportRows(s.state, outsider),
      exportRows(s.state, null),
      starFeed(s.state),
      timeStats(s.state, null),
      jokeCalendar(s.state, null, '2026-10-06', 53),
      ...TOP_PERIODS.flatMap((period) => TOP_KINDS.map((kind) => top(s.state, period, now, kind))),
    ];
    const rewinds = availableRewinds(s.state, now);
    for (const memberId of s.state.members.keys()) {
      views.push(memberProfile(s.state, memberId, outsider));
      for (const info of [...rewinds.months, ...rewinds.years]) {
        views.push(rewind(s.state, memberId, parseRewindKey(info.key)!, now));
      }
    }
    const json = JSON.stringify(views);
    expect(json).toContain('une blague publique');
    expect(json).not.toContain('SENTINELLE');
  });
});

describe('nobody rates a secret joke', () => {
  it('refuses a rating, even from a witness or the giver', () => {
    const s = hiddenJoke();
    for (const rater of ['Camille', 'Alex', 'Noé']) {
      expect(rateJoke(s.state, s.id(rater), s.batonId, 3, s.ctx)).toMatchObject({
        ok: false,
        error: { code: 'FORBIDDEN' },
      });
      expect(jokesToRate(s.state, s.id(rater), s.ctx.now)).toEqual([]);
      expect(jokeView(s.state, s.batonId, s.id(rater), s.ctx.now)?.cannotRate).toMatch(
        /secret défense/,
      );
    }
  });

  it('keeps earlier ratings in the log but shows no average while it is secret', () => {
    const s = hiddenJoke();
    const view = jokeView(s.state, s.batonId, s.id('Sam'), s.ctx.now)!;
    expect(view.ratings).toBeNull();
    expect(view.score).toBeNull();
    expect(memberProfile(s.state, s.id('Sam'), s.id('Sam'))!.jokes[0]!.average).toBeNull();
    expect(view.ratingCount).toBe(0);
    expect(feed(s.state, s.id('Noé'))[0]!.ratingCount).toBe(0);
    expect(exportRows(s.state, s.id('Noé'))[0]!.votes).toBe(0);
    expect(s.state.batons.get(s.batonId)?.ratings.size).toBe(4);
  });

  it('opens the vote again once revealed, within the 30 days', () => {
    const s = hiddenJoke();
    s.reveal('Alex', s.batonId);
    expect(s.rate('Max', s.batonId, 4)).toHaveLength(1);
  });
});

describe('a secret joke stays out of the Top 10 and the Rewind', () => {
  it('is not ranked, and comes back once revealed', () => {
    const s = hiddenJoke();
    expect(top(s.state, 'all', s.ctx.now, 'worst')).toEqual([]);
    expect(top(s.state, 'all', s.ctx.now, 'best')).toEqual([]);
    s.reveal('Sam', s.batonId);
    expect(top(s.state, 'all', s.ctx.now, 'worst').map((e) => e.id)).toEqual([s.batonId]);
    expect(top(s.state, 'all', s.ctx.now, 'best').map((e) => e.id)).toEqual([s.batonId]);
  });

  it('is in no joke slide of the Rewind, while the bâton still counts there', () => {
    const s = hiddenJoke();
    s.ctx.advance(30 * DAY);
    const period = parseRewindKey('2026-10')!;
    const sam = rewind(s.state, s.id('Sam'), period, s.ctx.now)!;
    expect(sam.me.received).toBe(1);
    expect(sam.team.total).toBe(1);
    expect(sam.worstJoke).toBeNull();
    expect(sam.divisiveJoke).toBeNull();
    expect(sam.team.jokeOfPeriod).toBeNull();
    expect(sam.team.bestJoke).toBeNull();
    // The ratings given to a secret joke do not count either.
    const camille = rewind(s.state, s.id('Camille'), period, s.ctx.now)!;
    expect(camille.ratingsGiven).toBe(0);
    expect(camille.averageGiven).toBeNull();

    s.reveal('Sam', s.batonId);
    const revealed = rewind(s.state, s.id('Sam'), period, s.ctx.now)!;
    expect(revealed.worstJoke?.id).toBe(s.batonId);
    expect(rewind(s.state, s.id('Camille'), period, s.ctx.now)!.ratingsGiven).toBe(1);
  });
});
