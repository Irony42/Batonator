// Seasonal themes: a theme may only be on offer for part of the year (the New Year one, all January).
// The dates are the reader's own, local ones. index.html repeats this logic before the first paint.

/** A window of the year, both ends included, as « MM-DD ». */
export interface Season {
  from: string;
  to: string;
}

/** `?apercu=nouvel-an` in the address shows the New Year as on next 1 January, to try it early. */
const PREVIEW = 'nouvel-an';

/** Today, or next 1 January when the address asks for a preview of the New Year. */
export function today(): Date {
  const now = new Date();
  try {
    if (new URLSearchParams(window.location.search).get('apercu') === PREVIEW) {
      return new Date(now.getFullYear() + (now.getMonth() === 0 ? 0 : 1), 0, 1, 9);
    }
  } catch {
    // No location (tests without a window): today it is.
  }
  return now;
}

function monthDay(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function inSeason(season: Season, date: Date): boolean {
  const day = monthDay(date);
  return season.from <= season.to
    ? day >= season.from && day <= season.to
    : day >= season.from || day <= season.to;
}
