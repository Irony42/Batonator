import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MemberView } from '@batonator/domain';
import { AvatarControls } from './AvatarEditor';

function renderControls(member: MemberView) {
  const fetchMock = vi.fn(async () => Response.json({ ...member, avatar: null }));
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AvatarControls member={member} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('AvatarControls (#72)', () => {
  it('offers to change the photo, and to remove it only when there is one', () => {
    renderControls({ id: 'm-sam', displayName: 'Sam', avatar: null });
    expect(screen.getByRole('button', { name: 'Changer ma photo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retirer ma photo' })).toBeNull();
  });

  it('removes my photo as me', async () => {
    const fetchMock = renderControls({ id: 'm-sam', displayName: 'Sam', avatar: 'a'.repeat(64) });
    await userEvent.click(screen.getByRole('button', { name: 'Retirer ma photo' }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/members/m-sam/avatar',
      expect.objectContaining({ method: 'DELETE', headers: { 'x-member-id': 'm-sam' } }),
    );
  });

  it('refuses a file too heavy to decode, before any upload', async () => {
    const fetchMock = renderControls({ id: 'm-sam', displayName: 'Sam', avatar: null });
    const huge = new File([new Uint8Array(21 * 1024 * 1024)], 'huge.jpg', { type: 'image/jpeg' });
    await userEvent.upload(screen.getByTestId('avatar-file'), huge);
    expect(screen.getByRole('alert')).toHaveTextContent('trop lourde');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
