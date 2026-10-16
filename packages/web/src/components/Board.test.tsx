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
  '/api/batons?limit=6': [
    {
      id: 'b-1',
      target: { id: 'm-olivier', displayName: 'Olivier' },
      giver: { id: 'm-pierre', displayName: 'Pierre' },
      quote: 'Le rHAMAS miettes !',
      jokeDate: '2026-10-14',
      givenAt: '2026-10-14T09:00:00.000Z',
      ratingCount: 1,
    },
    {
      id: 'b-2',
      target: { id: 'm-olivier', displayName: 'Olivier' },
      giver: { id: 'm-pierre', displayName: 'Pierre' },
      quote: 'C’est un must. Elon MUST',
      jokeDate: '2026-10-15',
      givenAt: '2026-10-15T08:00:00.000Z',
      ratingCount: 1,
    },
  ],
  '/api/calendar': {
    weeks: [
      [
        { day: '2026-10-13', count: 1 },
        { day: '2026-10-14', count: 2 },
        { day: '2026-10-15', count: 0 },
      ],
    ],
    longestStreak: 4,
  },
  '/api/rewinds': { months: [], years: [] },
  '/api/batons/to-rate?limit=20': [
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

    const ranking = screen.getByRole('region', { name: 'Le classement' });
    const mine = (await within(ranking).findByRole('link', { name: /Vincent/ })).closest('li')!;
    const other = within(ranking)
      .getByRole('link', { name: /Olivier/ })
      .closest('li')!;
    expect(within(mine).getByText('toi')).toBeVisible();
    expect(within(other).queryByText('toi')).not.toBeInTheDocument();

    await userEvent.click(within(other).getByRole('button', { name: 'Mettre un bâton à Olivier' }));
    expect(onGive).toHaveBeenCalledWith('m-olivier');
  });

  it('lets me rate the recent bâtons I have not rated, right in the list (#49)', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? Response.json({}) : Response.json(responses[url]),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={() => {}} />
      </QueryClientProvider>,
    );

    expect(screen.queryByRole('region', { name: 'À noter' })).not.toBeInTheDocument();
    const recent = screen.getByRole('region', { name: 'Derniers bâtons' });
    const scale = await within(recent).findByRole('group', {
      name: 'Noter « Le rHAMAS miettes ! »',
    });
    expect(within(recent).getByText('1 à noter')).toBeInTheDocument();
    expect(
      within(recent).queryByRole('group', { name: 'Noter « C’est un must. Elon MUST »' }),
    ).not.toBeInTheDocument();
    await userEvent.click(within(scale).getByRole('button', { name: '4 sur 5 : Infect' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/batons/b-1/rating',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ value: 4 }) }),
    );
  });

  it('crowns the leader and shows the team streak in their own tiles', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-olivier" onGive={() => {}} />
      </QueryClientProvider>,
    );

    const hero = await screen.findByRole('region', { name: 'Le roi du moment' });
    expect(await within(hero).findByRole('link', { name: 'Vincent' })).toBeInTheDocument();
    expect(within(hero).getByText('3/5 vers son 1e paquet')).toBeInTheDocument();
    const streak = screen.getByRole('region', { name: 'Série en cours' });
    expect(await within(streak).findByText('Record : 4 jours')).toBeInTheDocument();
    expect(within(streak).getByText('2')).toBeInTheDocument();
  });

  it('puts the teller first in the recent bâtons, the giver comes after (#38)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={() => {}} />
      </QueryClientProvider>,
    );
    const recent = screen.getByRole('region', { name: 'Derniers bâtons' });
    const item = await within(recent).findByRole('link', { name: /Elon MUST/ });
    expect(item.textContent).toMatch(/^O?Olivier · /);
    expect(item).toHaveTextContent('bâton de Pierre');
    expect(item).not.toHaveTextContent('→');
  });
});
