import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { JokeCalendar as Calendar } from '@batonator/domain';
import { calendarLevel, JokeCalendar } from './JokeCalendar';

const calendar: Calendar = {
  member: null,
  from: '2026-09-28',
  to: '2026-10-06',
  weeks: [
    [
      { day: '2026-09-28', count: 0 },
      { day: '2026-09-29', count: 1 },
      { day: '2026-09-30', count: 4 },
      { day: '2026-10-01', count: 0 },
      { day: '2026-10-02', count: 2 },
      { day: '2026-10-03', count: 0 },
      { day: '2026-10-04', count: 0 },
    ],
    [
      { day: '2026-10-05', count: 0 },
      { day: '2026-10-06', count: 1 },
      null,
      null,
      null,
      null,
      null,
    ],
  ],
  max: 4,
  total: 8,
  activeDays: 4,
  longestStreak: 2,
};

describe('JokeCalendar', () => {
  it('summarises the year for screen readers', () => {
    render(<JokeCalendar calendar={calendar} />);
    expect(
      screen.getByRole('img', {
        name: '8 bâtons sur 4 jours en un an, plus longue série : 2 jours de suite',
      }),
    ).toBeInTheDocument();
  });

  it('draws one cell per past day, with its count on hover', () => {
    const { container } = render(<JokeCalendar calendar={calendar} />);
    expect(container.querySelectorAll('.cal-grid .cal-cell')).toHaveLength(9);
    expect(container.querySelector('[title="4 bâtons le 30 septembre 2026"]')).toHaveClass(
      'level-4',
    );
    expect(container.querySelector('[title="Aucun bâton le 28 septembre 2026"]')).toHaveClass(
      'level-0',
    );
  });

  it('labels the months', () => {
    render(<JokeCalendar calendar={calendar} />);
    expect(screen.getByText('oct.')).toBeInTheDocument();
  });
});

describe('calendarLevel', () => {
  it('maps counts to five shades relative to the busiest day', () => {
    expect([0, 1, 2, 3, 4].map((n) => calendarLevel(n, 4))).toEqual([0, 1, 2, 3, 4]);
    expect(calendarLevel(1, 10)).toBe(1);
    expect(calendarLevel(0, 0)).toBe(0);
  });
});
