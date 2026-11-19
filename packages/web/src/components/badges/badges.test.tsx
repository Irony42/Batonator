import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AchievementView, MemberAchievements } from '@batonator/domain';
import { BadgeToast } from './BadgeToast';
import { Trophies } from './Trophies';

const badge = (over: Partial<AchievementView>): AchievementView => ({
  id: 'bucheron',
  family: 'recidive',
  familyLabel: 'Récidive',
  name: 'Le Bûcheron',
  description: 'Bâtons reçus des autres.',
  flavor: 'Chaque bâton compte.',
  title: 'Bûcheron',
  hint: null,
  secret: false,
  season: null,
  tier: 0,
  maxTier: 1,
  tierName: null,
  tiers: [],
  progress: null,
  holders: 0,
  ...over,
});

const sam = (achievements: AchievementView[], showcase: string[] = []): MemberAchievements => ({
  member: { id: 'm-sam', displayName: 'Sam', avatar: null },
  team: 8,
  unlocked: achievements.filter((a) => a.tier > 0).length,
  total: achievements.length,
  showcase,
  showcaseChosen: false,
  title: null,
  achievements,
});

const bucheron = badge({
  tier: 2,
  maxTier: 5,
  tierName: 'Fagot',
  tiers: ['Brindille', 'Fagot', 'Stère', 'Charpente', 'Forêt domaniale'].map((name, i) => ({
    name,
    goal: [1, 5, 20, 50, 100][i]!,
  })),
  progress: { current: 7, goal: 20 },
  holders: 2,
});
const toctoc = badge({
  id: 'toctoc',
  family: 'citations',
  familyLabel: 'La blague elle-même',
  name: null,
  description: null,
  flavor: null,
  title: null,
  hint: 'Qui est là ?',
  secret: true,
});
const jure = badge({
  id: 'jure',
  family: 'jury',
  name: 'Juré assidu',
  progress: { current: 3, goal: 10 },
});

function wrap(ui: React.ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

describe('Trophies', () => {
  it('shows the showcase with its rarity, then filters the trophy room', async () => {
    wrap(<Trophies data={sam([bucheron, toctoc, jure], ['bucheron'])} isMe memberId="m-sam" />);

    const showcase = screen.getByRole('heading', { name: 'Ta vitrine' }).closest('section')!;
    expect(within(showcase).getByText('Rare · 2 sur 8')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modifier ma vitrine' })).toBeInTheDocument();

    const room = screen.getByRole('list', { name: 'Salle des trophées' });
    expect(within(room).getAllByRole('listitem').length).toBeGreaterThan(2);
    expect(within(room).getByText('Indice : Qui est là ?')).toBeInTheDocument();
    expect(within(room).getByRole('heading', { name: /Badge secret/ })).toBeInTheDocument();
    expect(
      within(room).getByRole('progressbar', { name: 'Progression : 7 sur 20' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Secrets · 1' }));
    expect(screen.getByRole('button', { name: 'Secrets · 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(room).queryByText('Le Bûcheron')).not.toBeInTheDocument();
    expect(within(room).getByText('Indice : Qui est là ?')).toBeInTheDocument();
  });

  it('lets only the owner edit the showcase', () => {
    wrap(<Trophies data={sam([bucheron], ['bucheron'])} isMe={false} memberId="m-alex" />);
    expect(screen.getByRole('heading', { name: 'Sa vitrine' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier ma vitrine' })).not.toBeInTheDocument();
  });
});

describe('BadgeToast', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  function serve(...answers: MemberAchievements[]) {
    const fetch = vi.fn(async () =>
      Response.json(answers.length > 1 ? answers.shift() : answers[0]),
    );
    vi.stubGlobal('fetch', fetch);
  }

  it('says once how many badges one already had, then only the new ones', async () => {
    serve(sam([bucheron, jure]));
    const first = wrap(<BadgeToast memberId="m-sam" />);
    const catchUp = await screen.findByRole('complementary', { name: 'Badges' });
    expect(catchUp).toHaveTextContent(
      'Les badges sont arrivés. Tu en avais déjà 1 sans le savoir.',
    );
    await userEvent.click(within(catchUp).getByRole('button', { name: 'Fermer' }));
    first.unmount();

    serve(sam([bucheron, { ...jure, tier: 1 }]));
    wrap(<BadgeToast memberId="m-sam" />);
    const toast = await screen.findByRole('complementary', { name: 'Badges' });
    expect(toast).toHaveTextContent('Nouveau badge ! Juré assidu');
    expect(within(toast).getByRole('link', { name: 'Voir ma salle des trophées' })).toHaveAttribute(
      'href',
      '#/membre/m-sam',
    );
    await userEvent.click(within(toast).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('complementary', { name: 'Badges' })).not.toBeInTheDocument();
  });

  it('announces the first badge of a newcomer as news, not as a catch-up', async () => {
    serve(sam([jure]), sam([{ ...jure, tier: 1 }]));
    const client = new QueryClient();
    const view = render(
      <QueryClientProvider client={client}>
        <BadgeToast memberId="m-sam" />
      </QueryClientProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('complementary', { name: 'Badges' })).not.toBeInTheDocument();
    await client.invalidateQueries();
    expect(await screen.findByRole('complementary', { name: 'Badges' })).toHaveTextContent(
      'Nouveau badge ! Juré assidu',
    );
    view.unmount();
  });

  it('stays quiet when nothing is new', async () => {
    localStorage.setItem('batonator.badges.m-sam', JSON.stringify(['bucheron:2']));
    serve(sam([bucheron]));
    wrap(<BadgeToast memberId="m-sam" />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('complementary', { name: 'Badges' })).not.toBeInTheDocument();
  });
});
