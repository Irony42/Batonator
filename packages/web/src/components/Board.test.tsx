import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Board } from './Board';

const row = (id: string, displayName: string, received: number, stars = 0) => ({
  member: { id, displayName },
  received,
  given: 0,
  selfReported: 0,
  stars,
});

const responses: Record<string, unknown> = {
  '/api/board': [row('m-vincent', 'Vincent', 3), row('m-olivier', 'Olivier', 1, 2)],
  '/api/stars?limit=5': [
    {
      id: 's-1',
      target: { id: 'm-olivier', displayName: 'Olivier' },
      giver: { id: 'm-pierre', displayName: 'Pierre' },
      reason: 'Le cluster de test a tourné tout le week-end',
      givenAt: '2026-10-15T08:00:00.000Z',
      status: 'active',
      undoMsLeft: 0,
    },
  ],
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
    {
      id: 'b-3',
      target: { id: 'm-olivier', displayName: 'Olivier' },
      giver: { id: 'm-pierre', displayName: 'Pierre' },
      quote: null,
      secret: true,
      jokeDate: '2026-10-15',
      givenAt: '2026-10-15T07:00:00.000Z',
      ratingCount: 0,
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
        <Board memberId="m-vincent" onGive={onGive} onStar={() => {}} />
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
        <Board memberId="m-vincent" onGive={() => {}} onStar={() => {}} />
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
    await userEvent.click(within(scale).getByRole('button', { name: '4 sur 5 : Pas mal' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/batons/b-1/rating',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ score: 4 }) }),
    );
  });

  it('crowns the leader and shows the team streak in their own tiles', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-olivier" onGive={() => {}} onStar={() => {}} />
      </QueryClientProvider>,
    );

    const hero = await screen.findByRole('region', { name: 'Le roi du moment' });
    expect(await within(hero).findByRole('link', { name: 'Vincent' })).toBeInTheDocument();
    expect(within(hero).getByText('3/5 vers son 1er paquet')).toBeInTheDocument();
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
        <Board memberId="m-vincent" onGive={() => {}} onStar={() => {}} />
      </QueryClientProvider>,
    );
    const recent = screen.getByRole('region', { name: 'Derniers bâtons' });
    const item = await within(recent).findByRole('link', { name: /Elon MUST/ });
    expect(item.textContent).toMatch(/^O?Olivier · /);
    expect(item).toHaveTextContent('bâton de Pierre');
    expect(item).not.toHaveTextContent('→');
  });

  it('shows stars apart from bâtons: a count on the row, the reasons in their tile (#56)', async () => {
    const onStar = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={() => {}} onStar={onStar} />
      </QueryClientProvider>,
    );
    const ranking = screen.getByRole('region', { name: 'Le classement' });
    const olivier = (await within(ranking).findByRole('link', { name: /Olivier/ })).closest('li')!;
    expect(within(olivier).getByText('2 étoiles')).toBeInTheDocument();
    const stars = screen.getByRole('region', { name: 'Dernières étoiles' });
    const item = await within(stars).findByRole('link', { name: /cluster de test/ });
    expect(item).toHaveTextContent('étoile de Pierre');
    await userEvent.click(within(stars).getByRole('button', { name: '+ Donner une étoile' }));
    expect(onStar).toHaveBeenCalled();
  });

  it('shows a secret joke I may not read as classified, without its text (#83)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => Response.json(responses[url])),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Board memberId="m-vincent" onGive={() => {}} onStar={() => {}} />
      </QueryClientProvider>,
    );
    const recent = screen.getByRole('region', { name: 'Derniers bâtons' });
    const secret = await within(recent).findByText('Blague classée secret défense 🤐');
    expect(secret.closest('a')).toHaveAttribute('href', '#/blague/b-3');
  });
});
