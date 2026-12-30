import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

const labels = (container: HTMLElement) =>
  [...container.querySelectorAll('.sk-row')].map((r) => r.textContent ?? '');

describe('SankeyChart categories', () => {
  it.each([360, 800])('shows every category under its group without a tap (%ipx)', (width) => {
    chartWidth = width;
    const { container } = renderChart();
    const names = [...container.querySelectorAll('.sk-row-name')].map((r) => r.textContent);
    expect(names).toEqual(['餐食', '午餐', '飲料', '娛樂', '點數', '結餘']);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeInTheDocument();
  });

  it('never folds groups or categories away', () => {
    const many: FlowGroup[] = Array.from({ length: 9 }, (_, i) => ({
      id: `g${i}`,
      name: `群組${i}`,
      amount: 800,
      categories: Array.from({ length: 8 }, (_, j) => ({ id: `c${i}-${j}`, name: `分類${i}-${j}`, amount: 100 })),
    }));
    const { container } = renderChart(many, [{ id: 'c-pay', name: '月薪', amount: 10000 }]);
    expect(labels(container)).toHaveLength(9 * 9 + 1);
    expect(screen.queryByText('其他支出')).toBeNull();
  });

  it('marks an over-budget group', () => {
    const { container } = render(
      <MemoryRouter>
        <SankeyChart incomes={[]} groups={groups} overGroupIds={new Set(['g-food'])} />
      </MemoryRouter>,
    );
    expect(container.querySelector('.sk-row.is-over')).toHaveTextContent('餐食');
  });
});

describe('SankeyChart labels', () => {
  it('drops the 「・%」 part when there is no income to compare with', () => {
    chartWidth = 800;
    const { container } = renderChart(groups, []);
    const values = [...container.querySelectorAll('.sk-row-value')].map((v) => v.textContent ?? '');
    expect(values.length).toBeGreaterThan(0);
    expect(values.some((v) => v.endsWith('・'))).toBe(false);
  });
});
