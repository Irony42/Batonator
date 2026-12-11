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

    vi.setSystemTime(new Date(2027, 0, 20, 10));
    render(<ThemePicker />);
    expect(screen.getByRole('button', { name: 'Nouvel an' })).toBeInTheDocument();
  });
});
