import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaterfallChart } from './WaterfallChart';
import type { GroupBreakdown } from './DonutChart';

const groups: GroupBreakdown[] = [
  { id: 'g1', name: '居住', color: 'g3', amount: 15000, categories: [] },
  { id: 'g2', name: '餐食', color: 'g1', amount: 8000, categories: [] },
  { id: 'g3', name: '交通', color: 'g2', amount: 3000, categories: [] },
  { id: 'g4', name: '娛樂', color: 'g4', amount: 2000, categories: [] },
  { id: 'g5', name: '醫療', color: 'g5', amount: 1000, categories: [] },
];

describe('WaterfallChart', () => {
  it('bridges income through top 4 groups + 其他支出 to net balance', () => {
    render(<WaterfallChart income={50000} groups={groups} net={21000} />);
    const svg = screen.getByRole('img', { name: /^收支瀑布圖：/ });
    expect(svg).toHaveAccessibleName(
      '收支瀑布圖：總收入 +50,000、居住 −15,000、餐食 −8,000、交通 −3,000、娛樂 −2,000、其他支出 −1,000、結餘 +21,000',
    );
  });

  it('shows exact amount readout when clicking a step', async () => {
    const user = userEvent.setup();
    render(<WaterfallChart income={50000} groups={groups} net={21000} />);
    await user.click(screen.getByText('居住'));
    expect(screen.getByText(/−15,000/)).toBeInTheDocument();
  });
});
