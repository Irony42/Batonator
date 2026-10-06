import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SlideDeck } from './RewindPlayer';
import type { Slide } from '../rewindSlides';

const slides: Slide[] = [
  { id: 'intro', kicker: 'Rewind', title: 'Ton mois', lines: ['Accroche-toi.'] },
  { id: 'me', kicker: 'Ton compteur', title: 'Tu as fait fort', big: '4', lines: [] },
  {
    id: 'signature',
    kicker: 'Ta blague signature',
    title: 'Celle qu’on n’oubliera pas',
    lines: [],
    quote: { text: 'la pire', meta: 'Moyenne 4,7/5' },
  },
];

describe('SlideDeck', () => {
  it('walks through the slides with buttons and replays at the end', async () => {
    render(<SlideDeck slides={slides} />);
    expect(screen.getByRole('heading', { name: 'Ton mois' })).toBeInTheDocument();
    expect(screen.getByText('Diapo 1 sur 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByRole('heading', { name: 'Tu as fait fort' })).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText('« la pire »')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Rejouer' }));
    expect(screen.getByRole('heading', { name: 'Ton mois' })).toBeInTheDocument();
  });

  it('follows the arrow keys', () => {
    render(<SlideDeck slides={slides} />);
    const deck = screen.getByRole('region', { name: 'Rewind' });
    fireEvent.keyDown(deck, { key: 'ArrowRight' });
    expect(screen.getByText('Diapo 2 sur 3')).toBeInTheDocument();
    fireEvent.keyDown(deck, { key: 'ArrowLeft' });
    expect(screen.getByText('Diapo 1 sur 3')).toBeInTheDocument();
  });
});
