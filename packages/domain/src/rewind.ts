// The Rewind: a recap of a month or a year, Spotify Wrapped style.
// Unlike the joke page, a Rewind reveals averages: it is a deliberate end-of-period reveal
// (docs/adr/0004-rewind-reveals-ratings.md).
import { longestStreak } from './calendar.ts';
import type { BatonId, MemberId } from './events.ts';
import { memberView, type MemberView } from './members.ts';
import { bayesianScore, ratingSummary } from './ratings.ts';
import { addDays } from './rules.ts';
import { isAuthor, type Baton, type State } from './state.ts';
import { localTime, weekdayOf } from './time.ts';

export type RewindPeriod =
  { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number };

export interface RewindPeriodInfo {
  /** "2026-09" or "2026". */
  key: string;
  kind: RewindPeriod['kind'];
  /** "septembre 2026" or "2026". */
  label: string;
  from: string;
  to: string;
  /** False while the period is still running. */
  complete: boolean;
}

export interface RewindJoke {
  id: BatonId;
  quote: string;
  /** What it was about, shown before the joke; empty when none. */
  context: string;
  author: MemberView;
  /** The other authors of a joke told together (#96). */
  coAuthors: MemberView[];
  giver: MemberView;
  jokeDate: string;
  votes: number;
  average: number;
  score: number;
}

export interface Archetype {
  code: 'fantome' | 'sage' | 'recidiviste' | 'eclair' | 'juge' | 'honnete' | 'amateur';
  title: string;
  description: string;
}

export interface Rewind {
  period: RewindPeriodInfo;
  member: MemberView;
  me: { received: number; given: number; selfReported: number; rank: number; memberCount: number };
  /** The member's lowest-scored joke: their signature. */
  worstJoke: RewindJoke | null;
  divisiveJoke: RewindJoke | null;
  busiestWeekday: number | null;
  busiestHour: number | null;
  duo: { member: MemberView; exchanged: number } | null;
  longestStreak: number;
  ratingsGiven: number;
  averageGiven: number | null;
  archetype: Archetype;
  team: {
    total: number;
    podium: { member: MemberView; received: number }[];
    /** The team's lowest-scored joke of the period. */
    jokeOfPeriod: RewindJoke | null;
    /** The team's highest-scored joke of the period. */
    bestJoke: RewindJoke | null;
  };
}

const MONTH_LABEL = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function parseRewindKey(key: string): RewindPeriod | null {
  const month = /^(\d{4})-(\d{2})$/.exec(key);
  if (month) {
    const m = Number(month[2]);
    return m >= 1 && m <= 12 ? { kind: 'month', year: Number(month[1]), month: m } : null;
  }
  return /^\d{4}$/.test(key) ? { kind: 'year', year: Number(key) } : null;
}

export function periodInfo(period: RewindPeriod, now: Date): RewindPeriodInfo {
  const today = localTime(now.toISOString()).day;
  if (period.kind === 'year') {
    const to = `${period.year}-12-31`;
    return {
      key: String(period.year),
      kind: 'year',
      label: String(period.year),
      from: `${period.year}-01-01`,
      to,
      complete: to < today,
    };
  }
  const mm = String(period.month).padStart(2, '0');
  const from = `${period.year}-${mm}-01`;
  const next =
    period.month === 12
      ? `${period.year + 1}-01-01`
      : `${period.year}-${String(period.month + 1).padStart(2, '0')}-01`;
  const to = addDays(next, -1);
  return {
    key: `${period.year}-${mm}`,
    kind: 'month',
    label: MONTH_LABEL.format(new Date(`${from}T00:00:00.000Z`)),
    from,
    to,
    complete: to < today,
  };
}

/** Months and years that have at least one bâton, newest first. */
export function availableRewinds(
  state: State,
  now: Date,
): { months: RewindPeriodInfo[]; years: RewindPeriodInfo[] } {
  const months = new Set<string>();
  for (const baton of state.batons.values()) {
    if (baton.status === 'active') months.add(baton.jokeDate.slice(0, 7));
  }
  const sortedMonths = [...months].sort().reverse();
  const years = [...new Set(sortedMonths.map((m) => m.slice(0, 4)))];
  return {
    months: sortedMonths.map((key) => periodInfo(parseRewindKey(key)!, now)),
    years: years.map((key) => periodInfo(parseRewindKey(key)!, now)),
  };
}

export function rewind(
  state: State,
  memberId: MemberId,
  period: RewindPeriod,
  now: Date,
): Rewind | null {
  if (!state.members.has(memberId)) return null;
  const info = periodInfo(period, now);
  const batons = [...state.batons.values()].filter(
    (b) => b.status === 'active' && b.jokeDate >= info.from && b.jokeDate <= info.to,
  );

  const receivedBy = new Map<MemberId, number>([...state.members.keys()].map((id) => [id, 0]));
  for (const b of batons) {
    for (const a of b.authors) receivedBy.set(a, (receivedBy.get(a) ?? 0) + 1);
  }

  const mine = batons.filter((b) => isAuthor(b, memberId));
  const received = mine.length;
  const rank = 1 + [...receivedBy.values()].filter((n) => n > received).length;

  // A secret joke counts as a bâton, but neither its ratings nor its text show here (#83).
  const rated = batons.filter((b) => !b.hidden);
  const myRatings = rated.flatMap((b) => {
    const value = b.ratings.get(memberId);
    return value === undefined ? [] : [value];
  });
  const averageGiven = myRatings.length
    ? myRatings.reduce((sum, v) => sum + v, 0) / myRatings.length
    : null;

  const me = {
    received,
    given: batons.filter((b) => b.giverId === memberId && b.authors.some((a) => a !== memberId))
      .length,
    selfReported: mine.filter((b) => b.giverId === memberId).length,
    rank,
    memberCount: state.members.size,
  };

  const perDay = new Map<string, number>();
  for (const b of mine) perDay.set(b.jokeDate, (perDay.get(b.jokeDate) ?? 0) + 1);

  return {
    period: info,
    member: memberView(state, memberId),
    me,
    worstJoke: best(
      state,
      mine.filter((b) => !b.hidden && b.ratings.size > 0),
      lowScoreOf,
    ),
    divisiveJoke: best(
      state,
      mine.filter((b) => !b.hidden && b.ratings.size >= 3),
      spreadOf,
    ),
    busiestWeekday: mostFrequent(mine.map((b) => weekdayOf(b.jokeDate))),
    busiestHour: mostFrequent(mine.map((b) => localTime(b.givenAt).hour)),
    duo: duoOf(state, memberId, batons),
    longestStreak: longestStreak([...perDay.keys()]),
    ratingsGiven: myRatings.length,
    averageGiven,
    archetype: archetypeOf({
      received,
      rank,
      ratingsGiven: myRatings.length,
      averageGiven,
      selfReported: me.selfReported,
      maxInOneDay: Math.max(0, ...perDay.values()),
    }),
    team: {
      total: batons.length,
      podium: [...receivedBy.entries()]
        .filter(([, n]) => n > 0)
        .sort(
          ([a, na], [b, nb]) =>
            nb - na ||
            memberView(state, a).displayName.localeCompare(memberView(state, b).displayName, 'fr'),
        )
        .slice(0, 3)
        .map(([id, n]) => ({ member: memberView(state, id), received: n })),
      jokeOfPeriod: best(
        state,
        rated.filter((b) => b.ratings.size > 0),
        lowScoreOf,
      ),
      bestJoke: best(
        state,
        rated.filter((b) => b.ratings.size > 0),
        scoreOf,
      ),
    },
  };
}

function scoreOf(baton: Baton): number {
  return bayesianScore(ratingSummary(baton));
}

/** The lower the score, the worse the joke (5 = best since docs/adr/0009). */
function lowScoreOf(baton: Baton): number {
  return -scoreOf(baton);
}

/** Standard deviation of the ratings: how much the team disagrees. */
function spreadOf(baton: Baton): number {
  const values = [...baton.ratings.values()];
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
}

/** Highest value wins; ties go to the most recent joke. */
function best(state: State, batons: Baton[], value: (b: Baton) => number): RewindJoke | null {
  const winner = [...batons].sort(
    (a, b) => value(b) - value(a) || b.givenAt.localeCompare(a.givenAt),
  )[0];
  if (!winner) return null;
  const summary = ratingSummary(winner);
  return {
    id: winner.id,
    quote: winner.quote,
    context: winner.context,
    author: memberView(state, winner.targetId),
    coAuthors: winner.authors.slice(1).map((id) => memberView(state, id)),
    giver: memberView(state, winner.giverId),
    jokeDate: winner.jokeDate,
    votes: summary.count,
    average: summary.average ?? 0,
    score: bayesianScore(summary),
  };
}

/** Most frequent value; ties go to the smallest. Null for an empty list. */
function mostFrequent(values: number[]): number | null {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let winner: number | null = null;
  for (const [v, n] of counts) {
    const top = winner === null ? 0 : counts.get(winner)!;
    if (n > top || (n === top && winner !== null && v < winner)) winner = v;
  }
  return winner;
}

/** The teammate with whom the most bâtons were exchanged, both ways. */
function duoOf(state: State, memberId: MemberId, batons: Baton[]) {
  const exchanged = new Map<MemberId, number>();
  for (const b of batons) {
    // Each author of a joke told together exchanged this bâton with its giver (#96).
    for (const author of b.authors) {
      if (author === b.giverId) continue;
      const other = b.giverId === memberId ? author : author === memberId ? b.giverId : null;
      if (other) exchanged.set(other, (exchanged.get(other) ?? 0) + 1);
    }
  }
  const [top] = [...exchanged.entries()].sort(
    ([a, na], [b, nb]) =>
      nb - na ||
      memberView(state, a).displayName.localeCompare(memberView(state, b).displayName, 'fr'),
  );
  return top ? { member: memberView(state, top[0]), exchanged: top[1] } : null;
}

const ARCHETYPES: Record<Archetype['code'], Omit<Archetype, 'code'>> = {
  fantome: { title: 'Le Fantôme', description: 'Ni blague, ni vote. On te cherche encore.' },
  sage: { title: 'Sage silencieux', description: 'Pas une seule blague pourrie. Suspect.' },
  recidiviste: { title: 'Récidiviste', description: 'Personne n’a fait pire. Bravo ?' },
  eclair: { title: 'Éclair de stand-up', description: 'Plusieurs blagues pourries le même jour.' },
  juge: { title: 'Juge implacable', description: 'Tes notes ne pardonnent pas.' },
  honnete: { title: 'Honnêteté intellectuelle', description: 'Tu t’es dénoncé toi-même. Respect.' },
  amateur: { title: 'Amateur éclairé', description: 'Quelques blagues, rien d’irréparable.' },
};

function archetypeOf(s: {
  received: number;
  rank: number;
  ratingsGiven: number;
  averageGiven: number | null;
  selfReported: number;
  maxInOneDay: number;
}): Archetype {
  const code: Archetype['code'] =
    s.received === 0 && s.ratingsGiven === 0
      ? 'fantome'
      : s.received === 0
        ? 'sage'
        : s.rank === 1 && s.received >= 3
          ? 'recidiviste'
          : s.maxInOneDay >= 2
            ? 'eclair'
            : s.ratingsGiven >= 5 && s.averageGiven !== null && s.averageGiven <= 2
              ? 'juge'
              : s.selfReported > 0
                ? 'honnete'
                : 'amateur';
  return { code, ...ARCHETYPES[code] };
}
