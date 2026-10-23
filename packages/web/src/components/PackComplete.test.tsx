import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PackComplete } from './PackComplete';

beforeEach(() => {
  // jsdom has no modal dialogs: opening one only needs to make it visible here.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});

describe('PackComplete', () => {
  it('celebrates the fifth bâton in the theme’s words, then lets go', async () => {
    const onClose = vi.fn();
    render(
      <PackComplete
        member={{ id: 'm-alex', displayName: 'Alex', avatar: null }}
        count={10}
        onClose={onClose}
      />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Paquet complet !' });
    expect(dialog).toHaveTextContent('2e paquet');
    expect(dialog).toHaveTextContent('Alex vient de recevoir son 10e bâton. On barre !');
    await userEvent.click(screen.getByRole('button', { name: 'Bien joué (ou pas)' }));
    expect(onClose).toHaveBeenCalled();
  });
});
