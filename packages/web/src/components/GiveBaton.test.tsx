import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GiveBaton } from './GiveBaton';

const names = ['Alex', 'Sam', 'Lou', 'Max', 'Noé', 'Eli', 'Jo', 'Camille'];
const members = names.map((displayName) => ({ id: `m-${displayName}`, displayName }));
let fetchMock: ReturnType<typeof vi.fn>;
/** The latest bâtons, as GET /api/batons serves them. */
let feed: unknown[] = [];

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GiveBaton memberId="m-Alex" onClose={() => {}} onGiven={() => {}} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  feed = [];
  // jsdom has no modal dialogs: opening one only needs to make it visible here.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/members') return Response.json(members);
    if (url.startsWith('/api/batons?') && init?.method === 'GET') return Response.json(feed);
    return Response.json({}, { status: 201 });
  });
  vi.stubGlobal('fetch', fetchMock);
  open();
});
afterEach(() => vi.unstubAllGlobals());

const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

describe('GiveBaton', () => {
  it('asks who, then the context, then the joke; date and witnesses wait under "Plus de détails"', async () => {
    const who = await screen.findByRole('group', { name: 'Qui a fait la blague ?' });
    expect(within(who).getByRole('radio', { name: 'Sam' })).toBeInTheDocument();
    expect(
      within(who).getByRole('radio', { name: 'Alex (auto-dénonciation)' }),
    ).toBeInTheDocument();
    const context = screen.getByLabelText('Le contexte (facultatif)');
    const quote = screen.getByLabelText('La blague, mot pour mot');
    expect(context).toBeVisible();
    expect(context).toHaveAccessibleDescription(
      'De quoi on parlait ? Pour que la blague se comprenne.',
    );
    // The setup comes first, as on the joke page.
    expect(context.compareDocumentPosition(quote) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByLabelText('Quand ?')).not.toBeVisible();

    await userEvent.click(screen.getByText('Plus de détails'));
    expect(screen.getByLabelText('Quand ?')).toBeVisible();
  });

  it('explains what is missing in its own words, next to each field', async () => {
    await screen.findByRole('radio', { name: 'Sam' });
    await userEvent.click(screen.getByRole('button', { name: 'Mettre le bâton' }));

    expect(
      screen.getByRole('group', { name: 'Qui a fait la blague ?' }),
    ).toHaveAccessibleDescription('Choisis qui a fait la blague.');
    const quote = screen.getByLabelText('La blague, mot pour mot');
    expect(quote).toHaveAttribute('aria-invalid', 'true');
    expect(quote).toHaveAccessibleDescription(/Écris la blague : 3 caractères au moins\./);
    expect(posts()).toHaveLength(0);
  });

  it('says how many witnesses are allowed and stops at that number', async () => {
    await screen.findByRole('radio', { name: 'Sam' });
    await userEvent.click(screen.getByRole('radio', { name: 'Sam' }));
    await userEvent.click(screen.getByText('Plus de détails'));
    const witnesses = screen.getByRole('group', { name: 'Témoins (facultatif, 5 au maximum)' });
    const boxes = within(witnesses).getAllByRole('checkbox');
    for (const box of boxes.slice(0, 5)) await userEvent.click(box);
    expect(boxes[5]).toBeDisabled();
    expect(boxes[0]).toBeEnabled();
  });

  it('classifies the joke secret défense when asked (#83)', async () => {
    await userEvent.click(await screen.findByRole('radio', { name: 'Sam' }));
    await userEvent.type(screen.getByLabelText('La blague, mot pour mot'), 'Trop borderline');
    await userEvent.click(screen.getByRole('checkbox', { name: /Secret défense/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Mettre le bâton' }));
    expect(JSON.parse(String(posts()[0]![1].body))).toMatchObject({
      targetId: 'm-Sam',
      quote: 'Trop borderline',
      secret: true,
    });
  });

  it('gives one bâton to several authors of the same joke (#96)', async () => {
    await userEvent.click(await screen.findByRole('radio', { name: 'Sam' }));
    await userEvent.click(screen.getByText('La blague s’est faite à plusieurs ?'));
    const together = screen.getByRole('group', { name: /Avec qui \? Chacun prend le bâton/ });
    expect(within(together).queryByRole('checkbox', { name: 'Sam' })).not.toBeInTheDocument();
    await userEvent.click(within(together).getByRole('checkbox', { name: 'Lou' }));
    await userEvent.click(screen.getByText('Plus de détails'));
    const witnesses = screen.getByRole('group', { name: /Témoins/ });
    expect(within(witnesses).queryByRole('checkbox', { name: 'Lou' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('La blague, mot pour mot'), 'Le batt-riz');
    await userEvent.click(screen.getByRole('button', { name: 'Mettre le bâton' }));
    expect(JSON.parse(String(posts()[0]![1].body))).toMatchObject({
      targetId: 'm-Sam',
      coAuthorIds: ['m-Lou'],
    });
  });

  it('says what the chosen author got lately, and sends what it showed (#101)', async () => {
    const member = (name: string) => members.find((m) => m.displayName === name)!;
    feed = [
      {
        id: 'b-1',
        target: member('Sam'),
        coAuthors: [],
        giver: member('Lou'),
        quote: 'Le batt-riz',
        context: '',
        secret: false,
        jokeDate: '2026-12-14',
        givenAt: new Date(Date.now() - 2 * 60_000).toISOString(),
        ratingCount: 0,
      },
    ];
    cleanup();
    open();

    await userEvent.click(await screen.findByRole('radio', { name: 'Max' }));
    expect(screen.queryByText('Déjà au tableau ?')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Sam' }));
    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent(
      'Sam s’est pris un bâton il y a 2 minutes (de Lou) : « Le batt-riz »',
    );
    expect(screen.getByRole('button', { name: 'C’est la même, j’annule' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('La blague, mot pour mot'), 'Une autre');
    await userEvent.click(
      screen.getByRole('button', { name: 'C’est une autre blague : mettre le bâton' }),
    );
    expect(JSON.parse(String(posts()[0]![1].body))).toMatchObject({
      targetId: 'm-Sam',
      shownRecent: ['b-1'],
    });
  });
});
