import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { Month } from './Month';
import {
  fetchCategories,
  fetchEffectiveBudgets,
  fetchPeriodSeries,
  fetchTransactionsRange,
} from '../lib/api';
import { sumTotals } from '../lib/totals';
import { makeLedger, makeTx, renderWithProviders } from '../test/fixtures';
import type { LedgerOutletContext } from '../components/ledgerContext';
import type { BudgetRow, TransactionWithDetails } from '../lib/types';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCategories: vi.fn(),
  fetchEffectiveBudgets: vi.fn(),
  fetchPeriodSeries: vi.fn(),
  fetchTransactionsRange: vi.fn(),
}));

const personal = makeLedger();
const move = { group_id: 'g-move', group_name: '交通', group_color: 'g2' as const };

// Expense: food 120 + 280 = 400, move 900; income 50,000 (not part of the distribution).
const monthTxs: TransactionWithDetails[] = [
  makeTx({ id: 't1', amount: 120 }),
  makeTx({ id: 't2', amount: 280 }),
  makeTx({ id: 't3', amount: 900, ...move }),
  makeTx({ id: 't4', amount: 50000, group_id: 'g-pay', group_name: '薪資', kind: 'income' }),
];
const totalBudget: BudgetRow = {
  id: 'b-total', ledger_id: 'l-personal', group_id: null, category_id: null,
  amount: 20000, effective_from: '2026-11-01', created_at: '2026-11-01T00:00:00Z',
};

function renderPage({ seriesError = false } = {}) {
  vi.mocked(fetchCategories).mockResolvedValue([]);
  vi.mocked(fetchEffectiveBudgets).mockResolvedValue([totalBudget]);
  vi.mocked(fetchTransactionsRange).mockImplementation(async (_id, start) =>
    start === '2026-11-01' ? monthTxs : [],
  );
  vi.mocked(fetchPeriodSeries).mockImplementation(async (_id, _start, _end, bucket) => {
    if (seriesError) throw new TypeError('Failed to fetch');
    return bucket === 'month'
      ? [{ bucket_date: '2026-10-01', expense_total: 39200, income_total: 0 }, { bucket_date: '2026-11-01', expense_total: 1300, income_total: 50000 }]
      : [{ bucket_date: '2026-11-27', expense_total: 1300, income_total: 0 }];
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
const trend = () => within(screen.getByRole('region', { name: '支出趨勢' }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Month', () => {
  it('shows the title and current month, and cannot move into the future (C1)', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: '本月' })).toBeInTheDocument();
    expect(screen.getByText('2026 年 11 月')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下個月' })).toBeDisabled();
  });

  it('splits spending by group with the same total as 明細 (C2)', async () => {
    renderPage();
    const expense = sumTotals(monthTxs).expense;
    await waitFor(() => expect(distribution().getByText('共 1,300')).toBeInTheDocument());
    expect(expense).toBe(1300);
    const rows = distribution().getAllByTestId('legend-row').map((r) => r.textContent);
    expect(rows).toEqual(['交通69.2%900', '餐食30.8%400']);
    expect(distribution().getByRole('img', { name: '各群組支出比例' })).toBeInTheDocument();
  });

  it('shows the budget panel for the month (C2)', async () => {
    renderPage();
    const budget = within(screen.getByRole('region', { name: '11 月預算' }));
    await waitFor(() => expect(budget.getByText('18,700')).toBeInTheDocument());
  });

  it('draws the monthly trend by default (C3)', async () => {
    renderPage();
    expect(trend().getByRole('button', { name: '月' })).toHaveAttribute('aria-pressed', 'true');
    expect(fetchPeriodSeries).toHaveBeenCalledWith('l-personal', '2026-06-01', '2026-11-28', 'month');
    await waitFor(() =>
      expect(trend().getByRole('img', { name: /^支出趨勢：/ })).toHaveAccessibleName(
        '支出趨勢：6月 0、7月 0、8月 0、9月 0、10月 39,200、11月 1,300',
      ),
    );
    // Top gridline is the max times 1.12: 39,200 → 43,904.
    expect(trend().getByText('44k')).toBeInTheDocument();
  });

  it('switches the trend to weeks (C4)', async () => {
    const user = renderPage();
    await user.click(trend().getByRole('button', { name: '週' }));
    expect(fetchPeriodSeries).toHaveBeenLastCalledWith('l-personal', '2026-10-05', '2026-11-28', 'day');
    await waitFor(() =>
      expect(trend().getByRole('img', { name: /^支出趨勢：/ })).toHaveAccessibleName(/11\/23 1,300$/),
    );
  });

  it('moves every panel to the previous month (C5)', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '上個月' }));
    expect(screen.getByText('2026 年 10 月')).toBeInTheDocument();
    const budget = within(screen.getByRole('region', { name: '10 月預算' }));
    expect(budget.getByText('已結束')).toBeInTheDocument();
    expect(fetchTransactionsRange).toHaveBeenLastCalledWith('l-personal', '2026-10-01', '2026-10-31');
    expect(fetchPeriodSeries).toHaveBeenLastCalledWith('l-personal', '2026-05-01', '2026-10-31', 'month');
    expect(await distribution().findByText('這個月還沒有支出')).toBeInTheDocument();
  });

  it('reports a load failure at the top of the page (C6)', async () => {
    renderPage({ seriesError: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線');
  });
});
