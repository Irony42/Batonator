import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetBrandStyle } from '../brands';
import { StylePicker } from './StylePicker';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.style;
  resetBrandStyle();
});

describe('StylePicker', () => {
  it('uses the whiteboard style until someone picks another one, and remembers it', async () => {
    render(<StylePicker />);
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
    render(<StylePicker />);
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.style).toBe('tableau');
  });
});
