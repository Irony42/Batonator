import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WelcomeScreen } from './WelcomeScreen';

const me = {
  mode: 'account' as const,
  email: 'camille@shortways.com',
  member: null,
  claimable: [
    { id: 'm-camille', displayName: 'Camille', avatar: null },
    { id: 'm-noe', displayName: 'Noé', avatar: null },
  ],
};

function renderWelcome(claimable = me.claimable) {
  const fetchMock = vi.fn(async () =>
    Response.json({
      ...me,
      member: { id: 'm-camille', displayName: 'Camille', avatar: null },
      claimable: [],
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WelcomeScreen me={{ ...me, claimable }} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('WelcomeScreen', () => {
  it('shows who signed in and lets them claim an existing member', async () => {
    const fetchMock = renderWelcome();
    expect(screen.getByText('camille@shortways.com')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'C’est moi : Camille' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/link',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ memberId: 'm-camille' }) }),
    );
  });

  it('lets a newcomer join under a new name', async () => {
    const fetchMock = renderWelcome([]);
    expect(screen.queryByRole('button', { name: /C’est moi/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nouveau dans l’équipe ? Ton prénom'), 'Lou');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre l’équipe' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/me/join',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ displayName: 'Lou' }) }),
    );
  });
});
