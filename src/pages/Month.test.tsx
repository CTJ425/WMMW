import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { Month } from './Month';
import {
  fetchCategories,
  fetchEffectiveBudgets,
  fetchPeriodSeries,
  fetchPeriodSummary,
  fetchTransactionsRange,
} from '../lib/api';
import { sumTotals } from '../lib/totals';
import { makeLedger, makeTx, renderWithProviders } from '../test/fixtures';
import type { LedgerOutletContext } from '../components/ledgerContext';
import type { BudgetRow, PeriodSummaryItem, TransactionWithDetails } from '../lib/types';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCategories: vi.fn(),
  fetchEffectiveBudgets: vi.fn(),
  fetchPeriodSeries: vi.fn(),
  fetchPeriodSummary: vi.fn(),
  fetchTransactionsRange: vi.fn(),
}));

const personal = makeLedger();
const move = { group_id: 'g-move', group_name: '交通', group_color: 'g2' as const };

// Expense: food 120 + 280 = 400, move 900; income 50,000.
const monthTxs: TransactionWithDetails[] = [
  makeTx({ id: 't1', amount: 120, category_id: 'c-lunch', category_name: '午餐' }),
  makeTx({ id: 't2', amount: 280, category_id: 'c-dinner', category_name: '晚餐' }),
  makeTx({ id: 't3', amount: 900, category_id: 'c-mrt', category_name: '捷運', ...move }),
  makeTx({ id: 't4', amount: 50000, group_id: 'g-pay', group_name: '薪資', kind: 'income' }),
];

const summaryFixture: PeriodSummaryItem[] = [
  {
    group_id: 'g-move',
    group_name: '交通',
    group_color: 'g2',
    kind: 'expense',
    category_id: 'c-mrt',
    category_name: '捷運',
    total_amount: 900,
    tx_count: 1,
  },
  {
    group_id: 'g-food',
    group_name: '餐食',
    group_color: 'g1',
    kind: 'expense',
    category_id: 'c-lunch',
    category_name: '午餐',
    total_amount: 400,
    tx_count: 2,
  },
];

const totalBudget: BudgetRow = {
  id: 'b-total',
  ledger_id: 'l-personal',
  group_id: null,
  category_id: null,
  amount: 20000,
  effective_from: '2026-11-01',
  created_at: '2026-11-01T00:00:00Z',
};

function renderPage({ seriesError = false } = {}) {
  vi.mocked(fetchCategories).mockResolvedValue([]);
  vi.mocked(fetchEffectiveBudgets).mockResolvedValue([totalBudget]);
  vi.mocked(fetchTransactionsRange).mockImplementation(async (_id, start) =>
    start === '2026-11-01' ? monthTxs : [],
  );
  vi.mocked(fetchPeriodSummary).mockResolvedValue(summaryFixture);
  vi.mocked(fetchPeriodSeries).mockImplementation(async (_id, _start, _end, bucket) => {
    if (seriesError) throw new TypeError('Failed to fetch');
    return bucket === 'month'
      ? [
          { bucket_date: '2026-10-01', expense_total: 39200, income_total: 50000 },
          { bucket_date: '2026-11-01', expense_total: 1300, income_total: 50000 },
        ]
      : [{ bucket_date: '2026-11-28', expense_total: 1300, income_total: 0 }];
  });
  const context: LedgerOutletContext = {
    ledgers: [personal],
    currentLedger: personal,
    setLedgerId: () => {},
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline: false,
  };
  renderWithProviders(
    <Routes>
      <Route element={<Outlet context={context} />}>
        <Route path="/month" element={<Month />} />
      </Route>
    </Routes>,
    { route: '/month' },
  );
  return userEvent.setup();
}

const distribution = () => within(screen.getByRole('region', { name: '支出分布' }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Month (統計)', () => {
  it('shows the unified title, 日/週/月/年 switcher, and disables future navigation', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: '統計' })).toBeInTheDocument();
    expect(screen.getAllByText('2026 年 11 月').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: '月' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '下個月' })).toBeDisabled();
  });

  it('renders Donut chart with group ranking and expands subcategory drill-down on click', async () => {
    const user = renderPage();
    const expense = sumTotals(monthTxs).expense;
    await waitFor(() => expect(distribution().getByText('共 1,300')).toBeInTheDocument());
    expect(expense).toBe(1300);
    const rows = distribution().getAllByTestId('legend-row').map((r) => r.textContent);
    expect(rows).toEqual(['交通69.2%900', '餐食30.8%400']);
    expect(distribution().getByRole('img', { name: '各群組支出比例' })).toBeInTheDocument();

    await user.click(distribution().getByRole('button', { name: /餐食/ }));
    expect(distribution().getByText('晚餐')).toBeInTheDocument();
    expect(distribution().getByText('午餐')).toBeInTheDocument();
    expect(distribution().getByRole('link', { name: /查看「餐食」明細/ })).toHaveAttribute(
      'href',
      '/transactions?group=g-food',
    );
  });

  it('renders the 7x5 Calendar Heatmap and BudgetPanel in Month view', async () => {
    const user = renderPage();
    const budget = within(screen.getByRole('region', { name: '11 月預算' }));
    await waitFor(() => expect(budget.getByText('18,700')).toBeInTheDocument());

    const heatmap = within(screen.getByRole('region', { name: '每日消費熱力圖' }));
    await waitFor(() =>
      expect(heatmap.getByRole('grid', { name: '2026 年 11 月每日消費熱力圖' })).toBeInTheDocument(),
    );
    await user.click(heatmap.getByRole('button', { name: '11 月 28 日，支出 1,300' }));
    expect(heatmap.getByText(/11\/28（六）/)).toBeInTheDocument();
  });

  it('switches to 週 and 年 views with synchronized Bar Charts and hides BudgetPanel', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '週' }));
    expect(screen.queryByRole('region', { name: /月預算/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('region', { name: '本週每日消費' })).toBeInTheDocument(),
    );
    expect(fetchPeriodSummary).toHaveBeenCalledWith('l-personal', '2026-11-23', '2026-11-29');

    await user.click(screen.getByRole('button', { name: '年' }));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: '年度各月收支對比' })).toBeInTheDocument(),
    );
    expect(fetchPeriodSeries).toHaveBeenLastCalledWith('l-personal', '2026-01-01', '2026-12-31', 'month');
  });

  it('moves every panel to the previous month', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '上個月' }));
    expect(screen.getAllByText('2026 年 10 月').length).toBeGreaterThan(0);
    const budget = within(screen.getByRole('region', { name: '10 月預算' }));
    expect(budget.getByText('已結束')).toBeInTheDocument();
    expect(fetchTransactionsRange).toHaveBeenLastCalledWith('l-personal', '2026-10-01', '2026-10-31');
    expect(await distribution().findByText('這個期間還沒有支出')).toBeInTheDocument();
  });

  it('reports a load failure at the top of the page', async () => {
    renderPage({ seriesError: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線');
  });
});
