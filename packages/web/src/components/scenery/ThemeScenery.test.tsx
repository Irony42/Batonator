import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ThemeScenery } from './ThemeScenery';
import type { Scenery } from './stage';

const opening = () => 'opening' in document.documentElement.dataset;
const shown = () => document.querySelector('.scenery-cover');

let leave = vi.fn((done: () => void) => done());
const stopPage = vi.fn();
const scenery: Scenery = {
  hold: 2000,
  page: vi.fn(() => stopPage),
  cover: vi.fn(() => ({ leave, stop: () => {} })),
};
const show = async () => {
  const view = render(<ThemeScenery id="essai" scenery={scenery} />);
  await act(async () => {}); // the fonts
  return view;
};

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  leave = vi.fn((done: () => void) => done());
  vi.useFakeTimers({ now: new Date(2026, 9, 5, 9) });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('opens on the cover the first time of the day only', async () => {
  const { unmount } = await show();
  expect(opening()).toBe(true);
  expect(shown()).not.toBeNull();
  act(() => vi.advanceTimersByTime(2100));
  expect(opening()).toBe(false);
  expect(leave).toHaveBeenCalledTimes(1);
  expect(shown()).toBeNull();
  unmount();
  expect(stopPage).toHaveBeenCalled();

  await show();
  expect(opening()).toBe(false);
  expect(shown()).toBeNull();
});

it('lets the page in on a key', async () => {
  await show();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(opening()).toBe(false);
  expect(shown()).toBeNull();
});

it('lets the page in when the fonts never come', async () => {
  const fonts = { load: () => new Promise(() => {}) };
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
  render(<ThemeScenery id="essai" scenery={{ ...scenery, fonts: ['1px x'] }} />);
  act(() => vi.advanceTimersByTime(3600));
  expect(opening()).toBe(false);
  expect(shown()).toBeNull();
  Reflect.deleteProperty(document, 'fonts');
});

it('has a still scene and no cover when less motion is asked', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  await show();
  expect(opening()).toBe(false);
  expect(shown()).toBeNull();
  expect(scenery.page).toHaveBeenLastCalledWith(expect.anything(), { night: false, still: true });
});

it('paints a still scene again once its fonts are there', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  render(<ThemeScenery id="essai" scenery={{ ...scenery, fonts: ['1px x'] }} />);
  expect(scenery.page).toHaveBeenCalledTimes(1);
  await act(async () => {});
  expect(scenery.page).toHaveBeenCalledTimes(2);
});
