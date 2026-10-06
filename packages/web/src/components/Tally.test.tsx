import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tally } from './Tally';

describe('Tally', () => {
  it.each([
    [0, 0, 0, 0],
    [1, 1, 1, 0],
    [4, 1, 4, 0],
    [5, 1, 5, 1],
    [12, 3, 12, 2],
  ])(
    'draws %i bâtons as %i groups, %i strokes, %i crossings',
    (count, groups, strokes, crosses) => {
      const { container } = render(<Tally count={count} />);
      expect(container.querySelectorAll('[data-testid="tally-group"]')).toHaveLength(groups);
      expect(container.querySelectorAll('.tally-stroke')).toHaveLength(strokes);
      expect(container.querySelectorAll('.tally-cross')).toHaveLength(crosses);
    },
  );

  it('announces the count to screen readers', () => {
    render(<Tally count={1} />);
    expect(screen.getByRole('img', { name: '1 bâton' })).toBeInTheDocument();
  });
});
