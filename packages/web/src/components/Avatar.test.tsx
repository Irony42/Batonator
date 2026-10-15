import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, avatarColor, initials } from './Avatar';

describe('initials', () => {
  it('takes the first letter of up to two words', () => {
    expect(initials('Noé')).toBe('N');
    expect(initials('Jean-Pierre')).toBe('JP');
    expect(initials('  marie claire dupont ')).toBe('MC');
    expect(initials('élodie')).toBe('É');
  });
});

describe('Avatar', () => {
  it('keeps the same colour for the same member, whatever the name', () => {
    expect(avatarColor('m-1')).toBe(avatarColor('m-1'));
    const colours = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(avatarColor));
    expect(colours.size).toBeGreaterThan(2);
  });

  it('is decoration: the name next to it is what screen readers read', () => {
    const { container } = render(<Avatar member={{ id: 'm-1', displayName: 'Sam' }} />);
    const avatar = container.querySelector('.avatar')!;
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).toHaveTextContent('S');
  });
});
