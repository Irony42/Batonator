import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, avatarSlot, initials } from './Avatar';

describe('initials', () => {
  it('takes the first letter of up to two words', () => {
    expect(initials('Noé')).toBe('N');
    expect(initials('Jean-Pierre')).toBe('JP');
    expect(initials('  marie claire dupont ')).toBe('MC');
    expect(initials('élodie')).toBe('É');
  });
});

describe('Avatar', () => {
  it('keeps the same colour slot for the same member; the theme paints the slots', () => {
    expect(avatarSlot('m-1')).toBe(avatarSlot('m-1'));
    const slots = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(avatarSlot));
    expect(slots.size).toBeGreaterThan(2);
    const { container } = render(
      <Avatar member={{ id: 'm-1', displayName: 'Sam', avatar: null }} />,
    );
    expect(container.querySelector('.avatar')).toHaveClass(`avatar-c${avatarSlot('m-1')}`);
  });

  it('is decoration: the name next to it is what screen readers read', () => {
    const { container } = render(
      <Avatar member={{ id: 'm-1', displayName: 'Sam', avatar: null }} />,
    );
    const avatar = container.querySelector('.avatar')!;
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).toHaveTextContent('S');
  });

  it('shows the photo instead of the initials, with an empty alt, and falls back if it fails', () => {
    const hash = 'a'.repeat(64);
    const { container } = render(
      <Avatar member={{ id: 'm-1', displayName: 'Sam', avatar: hash }} />,
    );
    const avatar = container.querySelector('.avatar')!;
    const img = avatar.querySelector('img')!;
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('src', `/api/members/m-1/avatar?v=${hash}`);
    fireEvent.error(img);
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar).toHaveTextContent('S');
  });
});
