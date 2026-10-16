import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GiveStar } from './GiveStar';
import type { StarView } from '@batonator/domain';

const members = ['Alex', 'Olivier'].map((displayName) => ({ id: `m-${displayName}`, displayName }));
let fetchMock: ReturnType<typeof vi.fn>;
let onGiven: ReturnType<typeof vi.fn<(star: StarView) => void>>;

beforeEach(() => {
  // jsdom has no modal dialogs: opening one only needs to make it visible here.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  fetchMock = vi.fn(async (url: string) =>
    url === '/api/members' ? Response.json(members) : Response.json({ id: 's-1' }, { status: 201 }),
  );
  vi.stubGlobal('fetch', fetchMock);
  onGiven = vi.fn<(star: StarView) => void>();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GiveStar memberId="m-Alex" onClose={() => {}} onGiven={onGiven} />
    </QueryClientProvider>,
  );
});
afterEach(() => vi.unstubAllGlobals());

const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

describe('GiveStar (#56)', () => {
  it('asks who and why, and says what is missing', async () => {
    const who = await screen.findByRole('group', { name: 'Qui a fait la boulette ?' });
    expect(within(who).getByRole('radio', { name: 'Alex (auto-dénonciation)' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Donner l’étoile' }));
    expect(who).toHaveAccessibleDescription('Choisis qui a fait la boulette.');
    expect(screen.getByLabelText('Pourquoi ?')).toHaveAccessibleDescription(
      /Dis pourquoi : 3 caractères au moins\./,
    );
    expect(posts()).toHaveLength(0);
  });

  it('sends the star with its reason and an idempotency key', async () => {
    await userEvent.click(await screen.findByRole('radio', { name: 'Olivier' }));
    await userEvent.type(screen.getByLabelText('Pourquoi ?'), 'Bug en prod un vendredi');
    await userEvent.click(screen.getByRole('button', { name: 'Donner l’étoile' }));
    const [[url, init]] = posts() as [[string, RequestInit]];
    expect(url).toBe('/api/stars');
    expect(JSON.parse(String(init.body))).toEqual({
      targetId: 'm-Olivier',
      reason: 'Bug en prod un vendredi',
    });
    expect(init.headers).toHaveProperty('idempotency-key');
    expect(onGiven).toHaveBeenCalledWith({ id: 's-1' });
  });
});
