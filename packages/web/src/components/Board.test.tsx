import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Board } from './Board';

const row = (id: string, displayName: string, received: number) => ({
  member: { id, displayName },
  received,
  given: 0,
  selfReported: 0,
});

const responses: Record<string, unknown> = {
  '/api/board': [row('m-vincent', 'Vincent', 3), row('m-olivier', 'Olivier', 1)],
  '/api/batons?limit=15': [],
  '/api/rewinds': { months: [], years: [] },
  '/api/batons/to-rate': [
    {
      id: 'b-1',
      target: { id: 'm-olivier', displayName: 'Olivier' },
      giver: { id: 'm-pierre', displayName: 'Pierre' },
      quote: 'Le rHAMAS miettes !',
      jokeDate: '2026-10-14',
      givenAt: '2026-10-14T09:00:00.000Z',
      ratingCount: 1,
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('Board', () => {
  it('tells the current member which row is theirs, in words', async () => {
    const onGive = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={onGive} />
      </QueryClientProvider>,
    );

    const mine = (await screen.findByRole('link', { name: /Vincent/ })).closest('li')!;
    const other = screen.getByRole('link', { name: /Olivier/ }).closest('li')!;
    expect(within(mine).getByText('toi')).toBeVisible();
    expect(within(other).queryByText('toi')).not.toBeInTheDocument();

    await userEvent.click(within(other).getByRole('button', { name: 'Mettre un bâton à Olivier' }));
    expect(onGive).toHaveBeenCalledWith('m-olivier');
  });

  it('puts the jokes waiting for my vote on the board, one tap to rate', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? Response.json({}) : Response.json(responses[url]),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={() => {}} />
      </QueryClientProvider>,
    );

    const panel = await screen.findByRole('region', { name: 'À noter' });
    expect(within(panel).getByText('« Le rHAMAS miettes ! »')).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: '4 sur 5 : Infect' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/batons/b-1/rating',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ value: 4 }) }),
    );
  });
});
