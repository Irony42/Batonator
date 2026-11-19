import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TopKind } from '@batonator/domain';
import { Top10 } from './Top10';

const entry = (rank: number, score: number) => ({
  id: `b-${rank}`,
  rank,
  quote: `blague ${rank}`,
  target: { id: 'm-noe', displayName: 'Noé' },
  giver: { id: 'm-sam', displayName: 'Sam' },
  votes: 5,
  score,
  label: 'Pourrie',
});

function renderTop(kind: TopKind, entries: ReturnType<typeof entry>[]) {
  const fetch = vi.fn(async (_url: string) => Response.json(entries));
  vi.stubGlobal('fetch', fetch);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Top10 kind={kind} />
    </QueryClientProvider>,
  );
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('Top10', () => {
  it('puts the three worst jokes on a podium and grades every score at a glance', async () => {
    const fetch = renderTop(
      'worst',
      [1.4, 1.4, 1.6, 2.4, 2.6].map((score, i) => entry(i + 1, score)),
    );

    const podium = await screen.findByRole('list', { name: 'Podium' });
    expect(within(podium).getAllByRole('listitem')).toHaveLength(3);
    expect(within(podium).getByText('« blague 1 »')).toBeInTheDocument();
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/top?period=all&kind=worst');

    const rest = screen.getByRole('list', { name: 'La suite du classement' });
    expect(rest).toHaveAttribute('start', '4');
    expect(within(rest).getAllByRole('listitem')).toHaveLength(2);

    // Drawing detail: the gauge fills as many notches as the rounded score.
    const fourth = within(rest).getByText('« blague 4 »').closest('li')!;
    expect(fourth.querySelectorAll('.rating-gauge .on')).toHaveLength(2);
    const fifth = within(rest).getByText('« blague 5 »').closest('li')!;
    expect(fifth.querySelectorAll('.rating-gauge .on')).toHaveLength(3);
  });

  it('has a Top 10 of the best jokes too, each ranking at its own address', async () => {
    const fetch = renderTop('best', [entry(1, 4.6)]);

    expect(screen.getByRole('heading', { name: 'Top 10 des meilleures blagues' })).toBeVisible();
    const rankings = screen.getByRole('navigation', { name: 'Classement' });
    expect(within(rankings).getByRole('link', { name: /Les meilleures/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(rankings).getByRole('link', { name: /Les plus pourries/ })).toHaveAttribute(
      'href',
      '#/top',
    );
    await screen.findByText('« blague 1 »');
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/top?period=all&kind=best');
  });
});
