import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTheme } from '../themes';
import { ThemePicker } from './ThemePicker';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.style;
  resetTheme();
});

afterEach(() => {
  vi.useRealTimers();
});

/** The browser's calendar, in local time. */
function today(date: Date) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(date);
}

describe('ThemePicker', () => {
  it('uses the whiteboard style until someone picks another one, and remembers it', async () => {
    render(<ThemePicker />);
    const tableau = screen.getByRole('button', { name: 'Tableau' });
    const shortways = screen.getByRole('button', { name: 'Shortways' });
    expect(tableau).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(shortways);
    expect(shortways).toHaveAttribute('aria-pressed', 'true');
    expect(tableau).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.style).toBe('shortways');
    expect(localStorage.getItem('batonator.style')).toBe('shortways');
  });

  it('ignores a stored style that no longer exists', () => {
    localStorage.setItem('batonator.style', 'disparu');
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.style).toBe('tableau');
  });

  it('offers Pull moche from the first to the last day of December only', () => {
    for (const [day, offered] of [
      [new Date(2026, 10, 30, 23, 59), false],
      [new Date(2026, 11, 1, 0, 0), true],
      [new Date(2026, 11, 31, 23, 59), true],
      [new Date(2027, 0, 1, 0, 0), false],
    ] as const) {
      today(day);
      const { unmount } = render(<ThemePicker />);
      expect(!!screen.queryByRole('button', { name: 'Pull moche' }), day.toString()).toBe(offered);
      unmount();
    }
  });

  it('puts whoever kept Pull moche back on the default theme once December is over', () => {
    localStorage.setItem('batonator.style', 'pullmoche');
    today(new Date(2027, 0, 4, 12));
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.style).toBe('tableau');
  });
});
