import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inSeason, seasonOf, today } from '../season';
import {
  offeredThemes,
  chooseTheme,
  closeWelcome,
  pendingWelcome,
  resetTheme,
  THEMES,
} from './index';

const nouvelan = THEMES.find((t) => t.id === 'nouvelan')!;
const january = new Date(2027, 0, 12, 10);
const june = new Date(2026, 5, 15, 10);

function storedStyle() {
  resetTheme();
  // The value useTheme would read on load.
  return pendingWelcome()?.theme.id ?? localStorage.getItem('batonator.style');
}

beforeEach(() => {
  localStorage.clear();
  resetTheme();
});

describe('seasons', () => {
  it('holds both ends, and wraps over the new year', () => {
    const jan = { from: '01-01', to: '01-31' };
    expect(inSeason(jan, new Date(2027, 0, 1))).toBe(true);
    expect(inSeason(jan, new Date(2027, 0, 31, 23))).toBe(true);
    expect(inSeason(jan, new Date(2027, 1, 1))).toBe(false);
    expect(inSeason(jan, new Date(2026, 11, 31))).toBe(false);
    const fêtes = { from: '12-20', to: '01-05' };
    expect(inSeason(fêtes, new Date(2026, 11, 24))).toBe(true);
    expect(inSeason(fêtes, new Date(2027, 0, 3))).toBe(true);
    expect(inSeason(fêtes, new Date(2027, 0, 6))).toBe(false);
  });

  it.each([
    ['19/03', 'hiver'],
    ['20/03', 'printemps'],
    ['20/06', 'printemps'],
    ['21/06', 'ete'],
    ['21/09', 'ete'],
    ['22/09', 'automne'],
    ['20/12', 'automne'],
    ['21/12', 'hiver'],
    ['31/12', 'hiver'],
    ['01/01', 'hiver'],
  ])('on %s, the season is %s', (day, season) => {
    const [date, month] = day.split('/').map(Number);
    expect(seasonOf(new Date(2026, month! - 1, date))).toBe(season);
  });

  it('previews next 1 January with ?apercu=nouvel-an', () => {
    window.history.replaceState(null, '', '/?apercu=nouvel-an');
    try {
      expect(today()).toEqual(new Date(2027, 0, 1, 9));
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});

describe('the New Year theme', () => {
  it('is only on offer in January', () => {
    expect(offeredThemes(june)).not.toContain(nouvelan);
    expect(offeredThemes(january)).toContain(nouvelan);
  });

  it('is everyone’s theme in January until they have seen its welcome', () => {
    localStorage.setItem('batonator.style', 'shortways');
    expect(pendingWelcome(june)).toBeNull();
    expect(pendingWelcome(january)).toEqual({ theme: nouvelan, year: 2027 });

    localStorage.setItem('batonator.surprise.nouvelan', '2026');
    expect(pendingWelcome(january)).toEqual({ theme: nouvelan, year: 2027 });
    localStorage.setItem('batonator.surprise.nouvelan', '2027');
    expect(pendingWelcome(january)).toBeNull();
  });

  it('kept: stays until the end of January, then gives the previous theme back', () => {
    vi.setSystemTime(january);
    localStorage.setItem('batonator.style', 'arcade');
    closeWelcome(nouvelan, 2027, true);
    expect(localStorage.getItem('batonator.surprise.nouvelan')).toBe('2027');
    expect(localStorage.getItem('batonator.style')).toBe('nouvelan');
    expect(localStorage.getItem('batonator.style.avant')).toBe('arcade');
    expect(storedStyle()).toBe('nouvelan');

    vi.setSystemTime(new Date(2027, 1, 1, 10));
    resetTheme();
    expect(offeredThemes().map((t) => t.id)).not.toContain('nouvelan');
    chooseTheme('brutal');
    expect(localStorage.getItem('batonator.style')).toBe('brutal');
  });

  it('declined: back to the usual theme, the welcome does not come back this year', () => {
    vi.setSystemTime(january);
    localStorage.setItem('batonator.style', 'stickers');
    closeWelcome(nouvelan, 2027, false);
    expect(localStorage.getItem('batonator.style')).toBe('stickers');
    expect(storedStyle()).toBe('stickers');
  });

  it('declined the year after keeping it: back to the theme from before', () => {
    vi.setSystemTime(new Date(2028, 0, 3, 10));
    localStorage.setItem('batonator.style', 'nouvelan');
    localStorage.setItem('batonator.style.avant', 'arcade');
    localStorage.setItem('batonator.surprise.nouvelan', '2027');
    expect(pendingWelcome()).toEqual({ theme: nouvelan, year: 2028 });
    closeWelcome(nouvelan, 2028, false);
    expect(localStorage.getItem('batonator.style')).toBe('arcade');
  });
});
