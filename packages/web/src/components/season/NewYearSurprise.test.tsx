import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NewYearSurprise } from './NewYearSurprise';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.dataset.theme = 'light';
});

describe('NewYearSurprise', () => {
  it('counts down to the year, then offers the two looks', async () => {
    vi.useFakeTimers();
    render(<NewYearSurprise year={2027} onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'Passer' })).toHaveFocus();
    expect(screen.queryByRole('heading')).toBeNull();

    for (const shown of ['3', '2', '1']) {
      expect(screen.getByText(shown)).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(1000));
    }
    expect(screen.getByRole('heading', { name: /Bonne année\s*2027/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrer dans 2027' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: /Champagne/ })).toBeChecked();
  });

  it('sets the colour mode from the chosen look, then enters or keeps the usual theme', async () => {
    const onClose = vi.fn();
    render(<NewYearSurprise year={2027} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Passer' }));

    await userEvent.click(screen.getByRole('radio', { name: /Minuit doré/ }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('batonator.theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: /Minuit doré/ })).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Entrer dans 2027' }));
    expect(onClose).toHaveBeenLastCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Garder mon thème habituel' }));
    expect(onClose).toHaveBeenLastCalledWith(false);
  });
});
