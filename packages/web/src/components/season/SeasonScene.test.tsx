import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SeasonScene } from './SeasonScene';

// jsdom has no canvas: the valley stays blank, the opening goes on without it.

const opening = () => 'opening' in document.documentElement.dataset;

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.useFakeTimers({ now: new Date(2026, 9, 5, 9) });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('opens on the name of the season, then lets the page in', () => {
  const { unmount } = render(<SeasonScene />);
  expect(opening()).toBe(true);
  expect(screen.getByText('Blague d’octobre tombe avant les feuilles.')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(1800));
  expect(opening()).toBe(false);
  unmount();

  // The same day again: a shorter one.
  render(<SeasonScene />);
  expect(opening()).toBe(true);
  act(() => vi.advanceTimersByTime(800));
  expect(opening()).toBe(false);
});

it.each([
  ['a key', () => fireEvent.keyDown(window)],
  ['a click', () => fireEvent.pointerUp(window)],
  ['the wheel', () => fireEvent.wheel(window)],
])('lets the page in at once on %s', (_, hurry) => {
  render(<SeasonScene />);
  expect(opening()).toBe(true);
  hurry();
  act(() => vi.advanceTimersByTime(100));
  expect(opening()).toBe(false);
});

it('has no opening when less motion is asked, nor later when motion comes back', () => {
  let reduced = true;
  let changed = () => {};
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: (_: string, onChange: () => void) => (changed = onChange),
    removeEventListener: () => {},
  }));
  render(<SeasonScene />);
  expect(opening()).toBe(false);
  expect(document.querySelector('.season-title')).toBeNull();

  reduced = false;
  act(() => changed());
  expect(opening()).toBe(false);
  expect(document.querySelector('.season-title')).toBeNull();
});

it('gives the page back when the reader leaves the theme halfway', () => {
  const { unmount } = render(<SeasonScene />);
  unmount();
  expect(opening()).toBe(false);
});
