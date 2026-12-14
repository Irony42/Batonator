import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTheme } from '../themes';
import { ThemePicker } from './ThemePicker';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.style;
  resetTheme();
});

/** The browser's calendar, in local time (test/setup.ts fakes Date). */
function today(date: Date) {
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

  it('offers the New Year theme in January only', () => {
    const { unmount } = render(<ThemePicker />);
    expect(screen.queryByRole('button', { name: 'Nouvel an' })).toBeNull();
    unmount();

    today(new Date(2027, 0, 20, 10));
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Nouvel an' })).toBeInTheDocument();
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
    today(new Date(2027, 1, 4, 12));
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.style).toBe('tableau');
  });

  it('gives back the theme from before Pull moche once December is over', async () => {
    localStorage.setItem('batonator.style', 'arcade');
    today(new Date(2026, 11, 14, 12));
    const { unmount } = render(<ThemePicker />);
    await userEvent.click(screen.getByRole('button', { name: 'Pull moche' }));
    unmount();

    today(new Date(2027, 1, 4, 12));
    resetTheme();
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Arcade néon' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('offers no welcome with Pull moche: it is nobody’s theme by default in December', () => {
    today(new Date(2026, 11, 14, 12));
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
  });
});
