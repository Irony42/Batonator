import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JokeDetail } from './JokeDetail';

const secretJoke = (quote: string | null) => ({
  id: 'b-1',
  target: { id: 'm-sam', displayName: 'Sam' },
  coAuthors: [],
  giver: { id: 'm-alex', displayName: 'Alex' },
  quote,
  secret: true,
  context: quote === null ? null : 'En daily',
  jokeDate: '2026-10-14',
  givenAt: '2026-10-14T09:00:00.000Z',
  ratingCount: 0,
  witnesses: [],
  status: 'active',
  myRating: null,
  cannotRate: 'Blague classée secret défense : on ne la note pas.',
  ratings: null,
  score: null,
  undoMsLeft: 0,
});

function show(memberId: string, view: object) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
    Response.json(init?.method === 'POST' ? { ...view, secret: false } : view),
  );
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <JokeDetail id="b-1" memberId={memberId} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('JokeDetail, secret défense (#83)', () => {
  it('shows the classified label to an outsider, without context, vote or average', async () => {
    show('m-noe', secretJoke(null));
    expect(await screen.findByText('Blague classée secret défense 🤐')).toBeVisible();
    expect(screen.queryByText(/Contexte/)).not.toBeInTheDocument();
    expect(screen.getByText(/on ne la note pas/)).toBeVisible();
    expect(screen.queryByText(/La moyenne s’affiche/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /secret défense/ })).not.toBeInTheDocument();
  });

  it('lets the author read it and lift the secret', async () => {
    const fetchMock = show('m-sam', secretJoke('Trop borderline'));
    expect(await screen.findByText('« Trop borderline »')).toBeVisible();
    expect(screen.getByText(/seuls l’auteur, la personne qui a mis le bâton/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Lever le secret défense' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/batons/b-1/reveal',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
