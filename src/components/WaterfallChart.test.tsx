import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WaterfallChart } from './WaterfallChart';

const steps = [
  { key: '01', label: '1 月', value: 12000 },
  { key: '02', label: '2 月', value: -4800 },
  { key: '03', label: '3 月', value: 9600 },
];

describe('WaterfallChart', () => {
  it('lists every step and closes with the running total', () => {
    render(<WaterfallChart steps={steps} totalLabel="全年" />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      '收支瀑布圖：1 月 +12,000、2 月 −4,800、3 月 +9,600、全年 +16,800',
    );
  });

  it('prints full labels and signed values, marking deficits', () => {
    const { container } = render(<WaterfallChart steps={steps} totalLabel="全年" />);
    expect(screen.getByText('2 月')).toBeInTheDocument();
    expect(screen.getByText('−4,800')).toHaveClass('over');
    expect(container.querySelectorAll('.wf-row')).toHaveLength(4);
  });

  it('floats each bar from the previous running total', () => {
    const { container } = render(<WaterfallChart steps={steps} totalLabel="全年" />);
    const bars = [...container.querySelectorAll<HTMLElement>('.wf-bar')];
    // Scale 0..16,800 (max running total is 16,800 after 3 月).
    expect(parseFloat(bars[1].style.left)).toBeCloseTo((7200 / 16800) * 100);
    expect(parseFloat(bars[1].style.width)).toBeCloseTo((4800 / 16800) * 100);
  });
});
