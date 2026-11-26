import { describe, expect, it } from 'vitest';
import { authorNames, formatDay, formatScore, plural, timeAgo, todayUtc, ofName } from './format';
import { href, parseHash } from './router';

describe('ofName', () => {
  it('elides « de » before a vowel', () => {
    expect(ofName('Sam')).toBe('de Sam');
    expect(ofName('Alex')).toBe('d’Alex');
    expect(ofName('Élodie')).toBe('d’Élodie');
  });
});

describe('format', () => {
  const now = new Date('2026-10-06T09:00:00.000Z');

  it('says how long ago, in French', () => {
    expect(timeAgo('2026-10-06T08:59:30.000Z', now)).toBe('il y a 30 secondes');
    expect(timeAgo('2026-10-06T07:00:00.000Z', now)).toBe('il y a 2 heures');
    expect(timeAgo('2026-10-05T09:00:00.000Z', now)).toBe('hier');
  });

  it('formats days, scores and plurals', () => {
    expect(formatDay('2026-10-06')).toBe('6 octobre 2026');
    expect(formatScore(3.75)).toBe('3,8');
    expect(plural(1, 'vote', 'votes')).toBe('1 vote');
    expect(plural(0, 'vote', 'votes')).toBe('0 vote');
    expect(plural(4, 'vote', 'votes')).toBe('4 votes');
    expect(todayUtc(new Date('2026-10-06T23:30:00.000-02:00'))).toBe('2026-10-07');
  });
});

describe('router', () => {
  it('parses hash routes', () => {
    expect(parseHash('')).toEqual({ name: 'board' });
    expect(parseHash('#/top')).toEqual({ name: 'top', kind: 'worst' });
    expect(parseHash('#/top/meilleures')).toEqual({ name: 'top', kind: 'best' });
    expect(parseHash('#/stats')).toEqual({ name: 'stats' });
    expect(parseHash('#/rewind')).toEqual({ name: 'rewinds' });
    expect(parseHash('#/rewind/2026-09')).toEqual({ name: 'rewind', key: '2026-09' });
    expect(parseHash('#/rewind/2026/m%201')).toEqual({
      name: 'rewind',
      key: '2026',
      memberId: 'm 1',
    });
    expect(href.rewind('2026', 'm 1')).toBe('#/rewind/2026/m%201');
    expect(parseHash('#/blague/abc%20d')).toEqual({ name: 'joke', id: 'abc d' });
    expect(parseHash('#/membre/m-1')).toEqual({ name: 'member', id: 'm-1' });
    expect(parseHash('#/inconnu')).toEqual({ name: 'board' });
  });
});

describe('authorNames (#96)', () => {
  const m = (displayName: string) => ({ displayName });
  it('says the authors the way people do', () => {
    expect(authorNames({ target: m('Sam') })).toBe('Sam');
    expect(authorNames({ target: m('Sam'), coAuthors: [m('Lou')] })).toBe('Sam et Lou');
    expect(authorNames({ target: m('Sam'), coAuthors: [m('Lou'), m('Max')] })).toBe(
      'Sam, Lou et Max',
    );
  });
});
