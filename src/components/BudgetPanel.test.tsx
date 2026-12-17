import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { BudgetPanel } from './BudgetPanel';
import { makeTx, renderWithProviders } from '../test/fixtures';
import type { BudgetRow, CategoryGroup, CategoryWithGroup } from '../lib/types';

function budget(id: string, amount: number, scope: { group_id?: string; category_id?: string } = {}): BudgetRow {
  return {
    id,
    ledger_id: 'l-personal',
    group_id: scope.group_id ?? null,
    category_id: scope.category_id ?? null,
    amount,
    effective_from: '2026-11-01',
    created_at: '2026-11-01T00:00:00Z',
  };
}

const g = (id: string, name: string, color: CategoryGroup['color']): CategoryGroup => ({
  id, ledger_id: 'l-personal', name, kind: 'expense', color, sort_order: 0, archived_at: null,
});
const shop = g('g-shop', '購物', 'g8');
const categories: CategoryWithGroup[] = [
  { id: 'c-shop', ledger_id: 'l-personal', group_id: shop.id, name: '服飾', sort_order: 0, archived_at: null, group: shop },
];

// Spending 3,000 food, 900 move, 400 home, 300 fun = 4,600; plus income that must not count.
const txs = [
  makeTx({ id: 't1', group_id: 'g-food', group_name: '餐食', amount: 3000 }),
  makeTx({ id: 't2', group_id: 'g-move', group_name: '交通', group_color: 'g2', amount: 900 }),
  makeTx({ id: 't3', group_id: 'g-home', group_name: '居住', group_color: 'g3', amount: 400 }),
  makeTx({ id: 't4', group_id: 'g-fun', group_name: '娛樂', group_color: 'g4', amount: 300 }),
  makeTx({ id: 't5', group_id: 'g-pay', group_name: '薪資', kind: 'income', amount: 50000 }),
];
// Usage: fun 300/250 over, move 900/1,000, food 3,000/5,000, home 400/2,000, shop 0/1,000.
const budgets = [
  budget('b-total', 20000),
  budget('b-food', 5000, { group_id: 'g-food' }),
  budget('b-move', 1000, { group_id: 'g-move' }),
  budget('b-home', 2000, { group_id: 'g-home' }),
  budget('b-fun', 250, { group_id: 'g-fun' }),
  budget('b-shop', 1000, { group_id: 'g-shop' }),
];

function renderPanel(props: Partial<React.ComponentProps<typeof BudgetPanel>> = {}) {
  renderWithProviders(
    <BudgetPanel year={2026} month={10} budgets={budgets} transactions={txs} categories={categories} {...props} />,
  );
  return within(screen.getByRole('region', { name: /月預算/ }));
}

const rowNames = (panel: ReturnType<typeof renderPanel>) =>
  panel.getAllByTestId('budget-row').map((r) => r.querySelector('.nm')!.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('BudgetPanel', () => {
  it('shows what is left with the pace line for the current month (B1)', () => {
    const panel = renderPanel();
    expect(panel.getByRole('heading', { name: '11 月預算' })).toBeInTheDocument();
    expect(panel.getByText('還有 2 天')).toBeInTheDocument();
    expect(panel.getByText('15,400')).toBeInTheDocument();
    expect(panel.getByRole('img', { name: '已用 23%，今天的進度線在 93%' })).toBeInTheDocument();
    expect(panel.getByText('平均每天還能花 5,133（今天進度 93%）')).toBeInTheDocument();
  });

  it('lists every budget by usage, overspent first (B2)', () => {
    const panel = renderPanel();
    expect(rowNames(panel)).toEqual(['娛樂超支 50', '交通', '餐食', '居住', '購物']);
    expect(panel.queryByRole('link', { name: '看本月全部' })).not.toBeInTheDocument();
  });

  it('keeps three rows and a link to 本月 when compact (B3)', () => {
    const panel = renderPanel({ compact: true });
    expect(rowNames(panel)).toEqual(['娛樂超支 50', '交通', '餐食']);
    expect(panel.getByRole('link', { name: '看本月全部' })).toHaveAttribute('href', '/month');
  });

  it('drops the pace for a past month (B4)', () => {
    const panel = renderPanel({ month: 9 });
    expect(panel.getByRole('heading', { name: '10 月預算' })).toBeInTheDocument();
    expect(panel.getByText('已結束')).toBeInTheDocument();
    expect(panel.getByRole('img', { name: '已用 23%' })).toBeInTheDocument();
    expect(panel.queryByText(/今天進度/)).not.toBeInTheDocument();
  });

  it('points to budget settings when nothing is set (B5)', () => {
    const panel = renderPanel({ budgets: [] });
    expect(panel.getByText('尚未設定預算')).toBeInTheDocument();
    expect(panel.getByRole('link', { name: '設定預算' })).toHaveAttribute('href', '/settings/budgets');
  });

  it('shows loading text (B6)', () => {
    const panel = renderPanel({ loading: true });
    expect(panel.getByText('載入中...')).toBeInTheDocument();
  });
});
