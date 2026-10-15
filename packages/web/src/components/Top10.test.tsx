import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Top10 } from './Top10';

const entry = (rank: number, score: number) => ({
  id: `b-${rank}`,
  rank,
  quote: `blague ${rank}`,
  target: { id: 'm-noe', displayName: 'Noé' },
  giver: { id: 'm-sam', displayName: 'Sam' },
  votes: 5,
  score,
  label: 'Infect',
});

afterEach(() => vi.unstubAllGlobals());

describe('Top10', () => {
  it('puts the three worst jokes on a podium and grades every score at a glance', async () => {
    const entries = [4.3, 4.3, 4.2, 4.1, 2.6].map((score, i) => entry(i + 1, score));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json(entries)),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Top10 />
      </QueryClientProvider>,
    );

    const podium = await screen.findByRole('list', { name: 'Podium' });
    expect(within(podium).getAllByRole('listitem')).toHaveLength(3);
    expect(within(podium).getByText('« blague 1 »')).toBeInTheDocument();

    const rest = screen.getByRole('list', { name: 'La suite du classement' });
    expect(rest).toHaveAttribute('start', '4');
    expect(within(rest).getAllByRole('listitem')).toHaveLength(2);

    // Drawing detail: the gauge fills as many notches as the rounded score.
    const fourth = within(rest).getByText('« blague 4 »').closest('li')!;
    expect(fourth.querySelectorAll('.rating-gauge .on')).toHaveLength(4);
    const fifth = within(rest).getByText('« blague 5 »').closest('li')!;
    expect(fifth.querySelectorAll('.rating-gauge .on')).toHaveLength(3);
  });
});
