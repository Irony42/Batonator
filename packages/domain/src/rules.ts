const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Game rules. Product decisions live here, not scattered in handlers. */
export const RULES = {
  displayNameMax: 40,
  quoteMin: 3,
  quoteMax: 280,
  contextMax: 500,
  maxWitnesses: 5,
  /** A joke told together (#96): this many authors at most, each gets the bâton. */
  maxAuthors: 5,
  starReasonMin: 3,
  starReasonMax: 280,
  /** Profile photo (#72): the browser crops it square and reduces it to this side, in pixels. */
  avatarSide: 256,
  /** Largest photo the API accepts, in bytes. A 256 px JPEG weighs a few tens of KB. */
  avatarMaxBytes: 256 * 1024,
  /** A joke can be reported up to this many days after it was told. */
  backdateDays: 7,
  undoWindowMs: MINUTE_MS,
  ratingWindowMs: 30 * DAY_MS,
  /** The author and the giver may fix a joke's text this long after the bâton. */
  editWindowMs: DAY_MS,
  /**
   * The same joke given twice (#101): the give form shows the bâtons its authors got this recently,
   * and the server refuses one the form did not show.
   */
  duplicateWindowMs: 10 * MINUTE_MS,
  /** Daily limits, counted on the UTC day of the bâton, active bâtons only. */
  maxGivenPerDay: 5,
  maxPerGiverAndTargetPerDay: 2,
  maxReceivedPerDay: 3,
  maxSelfPerDay: 2,
  /** Ranking: Bayesian average with prior C weighted as m votes. */
  bayesM: 3,
  bayesC: 3,
  minVotesForRanking: 4,
  topSize: 10,
  /** Time zone for hours and local dates shown to people. */
  timeZone: 'Europe/Paris',
} as const;

export const DAY = DAY_MS;

/** UTC calendar day of an instant, as YYYY-MM-DD. */
export function utcDay(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  return utcDay(new Date(Date.parse(`${day}T00:00:00.000Z`) + days * DAY_MS));
}

export function isValidDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = Date.parse(`${day}T00:00:00.000Z`);
  return !Number.isNaN(parsed) && utcDay(new Date(parsed)) === day;
}
