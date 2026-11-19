import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RatingScale } from './RatingScale';

describe('RatingScale', () => {
  it('shows what every value means before anyone votes', () => {
    render(<RatingScale value={null} onRate={() => {}} />);
    const scale = screen.getByRole('group', { name: /Elle vaut combien, cette blague/ });
    for (const [value, label] of [
      [1, 'Nulle à pleurer'],
      [2, 'Pourrie'],
      [3, 'Bof'],
      [4, 'Pas mal'],
      [5, 'Drôle, en vrai'],
    ] as const) {
      const option = within(scale).getByRole('button', { name: `${value} sur 5 : ${label}` });
      expect(option).toHaveTextContent(label);
    }
    // Higher is better (docs/adr/0009): said in words, not only by the order of the buttons.
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 pour la plus nulle, 5 pour la meilleure',
    );
    // The axis names its ends with the same words as the options, not a third wording.
    expect(screen.getByText('1 · Nulle à pleurer')).toBeInTheDocument();
    expect(screen.getByText('5 · Drôle, en vrai')).toBeInTheDocument();
  });

  it('previews the meaning of a value on hover, then rates on click', async () => {
    const onRate = vi.fn();
    render(<RatingScale value={null} onRate={onRate} />);
    const four = screen.getByRole('button', { name: /^4 sur 5/ });
    await userEvent.hover(four);
    expect(screen.getByRole('status')).toHaveTextContent('4/5 · Pas mal : on a failli rire.');
    await userEvent.click(four);
    expect(onRate).toHaveBeenCalledWith(4);
  });

  it('ignores touch "hover" so a tap does not leave a stale preview', () => {
    render(<RatingScale value={4} onRate={() => {}} />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: /^5 sur 5/ }), {
      pointerType: 'touch',
    });
    expect(screen.getByRole('status')).toHaveTextContent('Ta note : 4/5 · Pas mal');
  });

  it('marks the current rating and confirms it in words', () => {
    render(<RatingScale value={3} onRate={() => {}} />);
    expect(screen.getByRole('button', { name: /^3 sur 5/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /^4 sur 5/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Ta note : 3/5 · Bof');
  });

  it('can be disabled while saving', () => {
    render(<RatingScale value={null} disabled onRate={() => {}} />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
