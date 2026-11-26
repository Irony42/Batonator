import { SECRET_JOKE_LABEL } from '@batonator/domain';

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
const day = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const decimal = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60],
  ['minute', 60],
  ['hour', 24],
  ['day', 30],
  ['month', 12],
  ['year', Infinity],
];

export function timeAgo(iso: string, now: Date = new Date()): string {
  let value = (Date.parse(iso) - now.getTime()) / 1000;
  for (const [unit, size] of STEPS) {
    if (Math.abs(value) < size) return relative.format(Math.round(value), unit);
    value /= size;
  }
  return relative.format(Math.round(value), 'year');
}

/** YYYY-MM-DD → "6 octobre 2026". */
export function formatDay(isoDay: string): string {
  return day.format(new Date(`${isoDay}T00:00:00.000Z`));
}

export function formatScore(value: number): string {
  return decimal.format(value);
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}

/** « de Sam », « d’Alex »: French elides « de » before a vowel. */
export function ofName(name: string): string {
  return /^[aeiouyàâäéèêëîïôöùûü]/i.test(name) ? `d’${name}` : `de ${name}`;
}

/** Today in UTC, the day the server counts quotas on. */
export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** A joke between French quotes, or the secret label when the viewer may not read it (#83). */
export function jokeText(quote: string | null): string {
  return quote === null ? SECRET_JOKE_LABEL : `« ${quote} »`;
}

/** The authors of a joke, as people say them: « Sam », « Sam et Lou », « Sam, Lou et Max » (#96). */
export function authorNames(joke: {
  target: { displayName: string };
  coAuthors?: { displayName: string }[];
}): string {
  const names = [joke.target, ...(joke.coAuthors ?? [])].map((m) => m.displayName);
  return names.length < 2 ? names[0]! : `${names.slice(0, -1).join(', ')} et ${names.at(-1)}`;
}
