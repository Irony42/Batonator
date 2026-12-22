import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NetworkScene } from './NetworkScene';

// jsdom has no canvas: the network stays blank, the opening goes on without it.

const opening = () => 'opening' in document.documentElement.dataset;
const cover = () => document.querySelector('.ways-cover');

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

it('opens on the cover once the logo is there, then lets the page in', () => {
  render(<NetworkScene />);
  expect(opening()).toBe(true);
  expect(screen.getByText(/^Nouvelle semaine, nouveau parcours/)).toBeInTheDocument();
  fireEvent.load(cover()!.querySelector('img')!);
  act(() => vi.advanceTimersByTime(1800));
  expect(opening()).toBe(false);
  expect(cover()).toBeNull();
});

it('lets the page in even when the logo never comes', () => {
  render(<NetworkScene />);
  act(() => vi.advanceTimersByTime(3600));
  expect(opening()).toBe(false);
});

it('does not wait longer for a logo that comes late', () => {
  render(<NetworkScene />);
  act(() => vi.advanceTimersByTime(3000));
  fireEvent.load(cover()!.querySelector('img')!);
  act(() => vi.advanceTimersByTime(600));
  expect(opening()).toBe(false);
});

it('has no cover when less motion is asked, nor later when motion comes back', () => {
  let reduced = true;
  let changed = () => {};
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: (_: string, onChange: () => void) => (changed = onChange),
    removeEventListener: () => {},
  }));
  render(<NetworkScene />);
  expect(opening()).toBe(false);
  expect(cover()).toBeNull();

  reduced = false;
  act(() => changed());
  expect(opening()).toBe(false);
  expect(cover()).toBeNull();
});
