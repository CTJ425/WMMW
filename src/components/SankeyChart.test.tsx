import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SankeyChart, type FlowGroup } from './SankeyChart';

// jsdom has no layout: report a fixed width so the chart draws (360 = phone, two-line labels).
let chartWidth = 360;
class FixedWidthObserver {
  constructor(private cb: ResizeObserverCallback) {}
  observe() {
    this.cb([{ contentRect: { width: chartWidth } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  disconnect() {}
  unobserve() {}
}

const groups: FlowGroup[] = [
  {
    id: 'g-food',
    name: '餐食',
    amount: 500,
    categories: [
      { id: 'c-lunch', name: '午餐', amount: 300 },
      { id: 'c-tea', name: '飲料', amount: 200 },
    ],
  },
  { id: 'g-fun', name: '娛樂', amount: 100, categories: [{ id: 'c-game', name: '點數', amount: 100 }] },
];

const renderChart = (g: FlowGroup[] = groups, incomes = [{ id: 'c-pay', name: '月薪', amount: 1000 }]) =>
  render(
    <MemoryRouter>
      <SankeyChart incomes={incomes} groups={g} />
    </MemoryRouter>,
  );

beforeEach(() => {
  chartWidth = 360;
  vi.stubGlobal('ResizeObserver', FixedWidthObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe('SankeyChart drill-down', () => {
  it('opens a group into its categories and goes back to the whole period', async () => {
    const user = userEvent.setup();
    renderChart();
    expect(screen.getByText('點右側的群組，看它的分類')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '看「餐食」的分類' }));
    expect(screen.getByRole('img', { name: '「餐食」的分類：午餐 300、飲料 200' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '看「娛樂」的分類' })).toBeNull();

    await user.click(screen.getByRole('button', { name: '← 全部' }));
    expect(screen.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeInTheDocument();
  });

  it('opens a group from the keyboard', async () => {
    const user = userEvent.setup();
    renderChart();
    screen.getByRole('button', { name: '看「娛樂」的分類' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('img', { name: '「娛樂」的分類：點數 100' })).toBeInTheDocument();
  });

  it('keeps the drill-down buttons outside the chart image so screen readers reach them', () => {
    renderChart();
    const button = screen.getByRole('button', { name: '看「餐食」的分類' });
    expect(button.tagName).toBe('BUTTON');
    expect(button.closest('[role="img"]')).toBeNull();
  });

  it('opens 其他支出 into the groups folded into it', async () => {
    const user = userEvent.setup();
    const many: FlowGroup[] = Array.from({ length: 8 }, (_, i) => ({
      id: `g${i}`,
      name: `群組${i}`,
      amount: 800 - i * 50,
      categories: [{ id: `c${i}`, name: `分類${i}`, amount: 800 - i * 50 }],
    }));
    renderChart(many, [{ id: 'c-pay', name: '月薪', amount: 10000 }]);
    await user.click(screen.getByRole('button', { name: '看「其他支出」的分類' }));
    expect(screen.getByRole('img', { name: '「其他支出」的分類：群組6 500、群組7 450' })).toBeInTheDocument();
  });
});

describe('SankeyChart labels', () => {
  it('drops the 「・%」 part when there is no income to compare with', () => {
    chartWidth = 800;
    const { container } = renderChart(groups, []);
    const values = [...container.querySelectorAll('.sk-value')].map((v) => v.textContent ?? '');
    expect(values.length).toBeGreaterThan(0);
    expect(values.some((v) => v.endsWith('・'))).toBe(false);
  });
});
