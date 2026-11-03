import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api';
import { SessionExpired, useSessionExpired } from './SessionExpired';

// What fetch hands back, with `redirect: 'manual'`, when Cloudflare Access sends an expired
// session to its login page (issue #82).
const accessRedirect = () =>
  ({ type: 'opaqueredirect', ok: false, status: 0, json: async () => null }) as Response;

afterEach(() => vi.unstubAllGlobals());

function Probe() {
  const expired = useSessionExpired();
  useQuery({ queryKey: ['board'], queryFn: api.board, retry: false });
  return <p>{expired ? 'expirée' : 'active'}</p>;
}

describe('session expired (#82)', () => {
  it('tells an Access redirect apart from a server down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => accessRedirect()),
    );
    await expect(api.board()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(fetch).toHaveBeenCalledWith(
      '/api/board',
      expect.objectContaining({ redirect: 'manual' }),
    );
  });

  it('notices it from any failed request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => accessRedirect()),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Probe />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('expirée')).toBeInTheDocument();
  });

  it('offers to sign in again', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    render(<SessionExpired />);
    expect(screen.getByRole('heading', { name: 'Ta session a expiré' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Se reconnecter' }));
    expect(reload).toHaveBeenCalled();
  });
});
