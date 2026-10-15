import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChart } from './BarChart';

describe('BarChart', () => {
  const bars = [
    { label: 'lundi', short: 'L', value: 2 },
    { label: 'mardi', short: 'M', value: 4 },
    { label: 'mercredi', short: 'M', value: 0 },
  ];

  it('names every bar with its label and count', () => {
    render(<BarChart title="Par jour" bars={bars} />);
    const list = screen.getByRole('list', { name: 'Par jour' });
    expect(list).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'lundi : 2 bâtons' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'mercredi : 0 bâton' })).toBeInTheDocument();
  });

  it('scales bars to the largest value and highlights it', () => {
    const { container } = render(<BarChart title="Par jour" bars={bars} />);
    const fills = [...container.querySelectorAll<HTMLElement>('.bar-fill')];
    expect(fills.map((f) => f.style.height)).toEqual(['50%', '100%', '0%']);
    expect(screen.getByRole('listitem', { name: /^mardi : 4 bâtons/ })).toHaveClass('is-max');
  });

  it('names the peak in words, not only in colour', () => {
    render(<BarChart title="Par jour" bars={bars} />);
    const peak = screen.getByRole('listitem', { name: 'mardi : 4 bâtons, le plus' });
    expect(peak).toHaveTextContent('pic');
  });

  it('draws empty bars when there is no data', () => {
    const { container } = render(
      <BarChart title="Vide" bars={bars.map((b) => ({ ...b, value: 0 }))} />,
    );
    expect(container.querySelectorAll('.is-max')).toHaveLength(0);
  });
});
