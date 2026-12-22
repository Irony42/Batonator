// Seasonal themes: a theme may only be on offer for part of the year (the New Year one, all January),
// or change its look with the four seasons (Saison).
// The dates are the reader's own, local ones. index.html repeats this logic before the first paint.

/** A window of the year, both ends included, as « MM-DD ». */
export interface Season {
  from: string;
  to: string;
}

export type SeasonName = 'printemps' | 'ete' | 'automne' | 'hiver';

/** The four seasons in France. The equinoxes and solstices move by a day or so: fixed dates here. */
export const SEASONS: Record<SeasonName, Season> = {
  printemps: { from: '03-20', to: '06-20' },
  ete: { from: '06-21', to: '09-21' },
  automne: { from: '09-22', to: '12-20' },
  hiver: { from: '12-21', to: '03-19' },
};

export const SEASON_NAMES = Object.keys(SEASONS) as SeasonName[];

/** `?apercu=nouvel-an` in the address shows the New Year as on next 1 January, to try it early. */
const PREVIEW = 'nouvel-an';

function preview(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('apercu');
  } catch {
    // No location (tests without a window): nothing to preview.
    return null;
  }
}

/** The season asked for with `?apercu=printemps`, `ete`, `automne` or `hiver`, if any. */
export function previewedSeason(): SeasonName | null {
  const asked = preview();
  return SEASON_NAMES.find((name) => name === asked) ?? null;
}

/**
 * Today, or the day the address asks to preview: next 1 January for the New Year, the first day of
 * a season for the Saison theme.
 */
export function today(): Date {
  const now = new Date();
  if (preview() === PREVIEW) {
    return new Date(now.getFullYear() + (now.getMonth() === 0 ? 0 : 1), 0, 1, 9);
  }
  const season = previewedSeason();
  if (season) {
    const [month, day] = SEASONS[season].from.split('-').map(Number);
    return new Date(now.getFullYear(), month! - 1, day, 9);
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

export function seasonOf(date: Date): SeasonName {
  return SEASON_NAMES.find((name) => inSeason(SEASONS[name], date))!;
}
