import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RatingScale } from './RatingScale';

describe('RatingScale', () => {
  it('shows what every value means before anyone votes', () => {
    render(<RatingScale value={null} onRate={() => {}} />);
    const scale = screen.getByRole('group', { name: /À quel point c’est pourri/ });
    for (const [value, label] of [
      [1, 'Ça passe… presque drôle'],
      [2, 'Mou du genou'],
      [3, 'Pourri'],
      [4, 'Infect'],
      [5, 'Légendaire, à encadrer'],
    ] as const) {
      const option = within(scale).getByRole('button', { name: `${value} sur 5 : ${label}` });
      expect(option).toHaveTextContent(label);
    }
    expect(screen.getByRole('status')).toHaveTextContent('plus c’est haut, plus c’est pourri');
    // The axis names its ends with the same words as the options, not a third wording.
    expect(screen.getByText('1 · Ça passe… presque drôle')).toBeInTheDocument();
    expect(screen.getByText('5 · Légendaire, à encadrer')).toBeInTheDocument();
  });

  it('previews the meaning of a value on hover, then rates on click', async () => {
    const onRate = vi.fn();
    render(<RatingScale value={null} onRate={onRate} />);
    const four = screen.getByRole('button', { name: /^4 sur 5/ });
    await userEvent.hover(four);
    expect(screen.getByRole('status')).toHaveTextContent(
      '4/5 · Infect : quelqu’un a quitté la réunion.',
    );
    await userEvent.click(four);
    expect(onRate).toHaveBeenCalledWith(4);
  });

  it('ignores touch "hover" so a tap does not leave a stale preview', () => {
    render(<RatingScale value={4} onRate={() => {}} />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: /^5 sur 5/ }), {
      pointerType: 'touch',
    });
    expect(screen.getByRole('status')).toHaveTextContent('Ta note : 4/5 · Infect');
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
    expect(screen.getByRole('status')).toHaveTextContent('Ta note : 3/5 · Pourri');
  });

  it('can be disabled while saving', () => {
    render(<RatingScale value={null} disabled onRate={() => {}} />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
