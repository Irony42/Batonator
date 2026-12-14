import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseTheme, resetTheme, THEMES } from '../../themes';
import { Hero } from './Hero';

const leader = (received: number) => ({
  member: { id: 'm-vincent', displayName: 'Vincent', avatar: null },
  received,
  given: 0,
  selfReported: 0,
  stars: 0,
});

afterEach(() => {
  localStorage.clear();
  resetTheme();
  vi.useRealTimers();
});

describe('Hero', () => {
  it('says the pack is complete at 5, 10 and 15 bâtons in every theme (#70)', () => {
    // December: Pull moche can only be picked then.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15, 12));
    for (const theme of THEMES) {
      act(() => chooseTheme(theme.id));
      for (const count of [5, 10, 15]) {
        const { unmount } = render(<Hero leader={leader(count)} loading={false} />);
        const hero = screen.getByRole('region', { name: 'Le roi du moment' });
        expect(hero.textContent, `${theme.id} at ${count}`).not.toMatch(/encore 0|\b1e\b/);
        expect(hero.textContent, `${theme.id} at ${count}`).not.toMatch(/vers son/);
        unmount();
      }
    }
  });

  it('counts towards the 1er pack before the fifth bâton', () => {
    render(<Hero leader={leader(3)} loading={false} />);
    expect(screen.getByText('3/5 vers son 1er paquet')).toBeInTheDocument();
  });
});
