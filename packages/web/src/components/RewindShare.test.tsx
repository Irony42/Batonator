import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Rewind } from '@batonator/domain';
import { RewindShare } from './RewindShare';

// The canvas does not exist in jsdom: the PNG is checked by the e2e test.
vi.mock('../shareCardImage', () => ({
  renderCard: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
  canShareFiles: () => false,
  shareCard: vi.fn(),
  downloadCard: vi.fn(),
}));

const rewind = {
  period: { key: '2026', kind: 'year', label: '2026', from: '', to: '', complete: true },
  member: { id: 'sam-1', displayName: 'Sam' },
  me: { received: 3, given: 0, selfReported: 0, rank: 1, memberCount: 4 },
  longestStreak: 2,
  archetype: { code: 'recidiviste', title: 'Récidiviste', description: '' },
} as unknown as Rewind;

describe('RewindShare', () => {
  it('copies the link to the Rewind, which names its owner', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<RewindShare rewind={rewind} own={false} />);
    await user.click(screen.getByRole('button', { name: 'Copier le lien' }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/#/rewind/2026/sam-1`);
    expect(screen.getByRole('status')).toHaveTextContent('Lien copié');
  });

  it('shows the link to copy by hand when the clipboard refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('refusé'));
    render(<RewindShare rewind={rewind} own />);
    await user.click(screen.getByRole('button', { name: 'Copier le lien' }));
    expect(screen.getByRole('textbox', { name: 'Copie ce lien :' })).toHaveValue(
      `${window.location.origin}/#/rewind/2026/sam-1`,
    );
  });

  it('offers no card on a colleague’s Rewind: it would show their name', () => {
    render(<RewindShare rewind={rewind} own={false} />);
    expect(screen.queryByRole('button', { name: 'Partager ma carte' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir mon Rewind' })).toHaveAttribute(
      'href',
      '#/rewind/2026',
    );
  });

  it('opens the card with a format, a theme and a preview', async () => {
    const user = userEvent.setup();
    render(<RewindShare rewind={rewind} own />);
    const toggle = screen.getByRole('button', { name: 'Partager ma carte' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Story (1080 × 1920)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
    expect(
      await screen.findByRole('img', { name: /Aperçu de la carte : Rewind 2026 de Sam/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Arcade néon' }));
    expect(screen.getByRole('button', { name: 'Arcade néon' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Télécharger l’image' })).toBeInTheDocument();
  });
});
