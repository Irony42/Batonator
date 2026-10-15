import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeToggle } from './ModeToggle';

function systemPrefersDark(dark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: dark && query === '(prefers-color-scheme: dark)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => vi.unstubAllGlobals());

describe('ModeToggle', () => {
  it('starts from the system preference and overrides it for good', async () => {
    systemPrefersDark(true);
    render(<ModeToggle />);
    const toggle = screen.getByRole('button', { name: 'Mode sombre' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('batonator.theme')).toBe('light');
  });

  it('keeps the stored choice over the system preference', () => {
    systemPrefersDark(false);
    localStorage.setItem('batonator.theme', 'dark');
    render(<ModeToggle />);
    expect(screen.getByRole('button', { name: 'Mode sombre' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
