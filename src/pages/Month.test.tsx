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
  fetchTagSummary,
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
  fetchTagSummary: vi.fn(),
  fetchTransactionsRange: vi.fn(),
}));

const personal = makeLedger();
const move = { group_id: 'g-move', group_name: '交通', group_color: 'g2' as const };

// Expense: food 120 + 280 = 400, move 900; income 50,000.
const monthTxs: TransactionWithDetails[] = [
  makeTx({ id: 't1', amount: 120, category_id: 'c-lunch', category_name: '午餐' }),
  makeTx({ id: 't2', amount: 280, category_id: 'c-dinner', category_name: '晚餐' }),
  makeTx({ id: 't3', amount: 900, category_id: 'c-mrt', category_name: '捷運', ...move }),
  makeTx({ id: 't4', amount: 50000, category_id: 'c-pay', category_name: '月薪', group_id: 'g-pay', group_name: '薪資', kind: 'income' }),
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

const tagSummary = [
  { tag_id: 'tokyo', tag_name: '東京旅行', expense_total: 900, income_total: 0, tx_count: 1 },
  { tag_id: 'refund', tag_name: '退款', expense_total: 0, income_total: 50, tx_count: 1 },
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
  vi.mocked(fetchTagSummary).mockImplementation(async (_id, start) => (start === '2026-11-01' ? tagSummary : []));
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

const distribution = () => within(screen.getByRole('region', { name: '錢從哪來、流去哪' }));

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

  it('leads with 結餘 and closes the totals with 收入 and 支出 beside it', async () => {
    renderPage();
    const totals = within(await screen.findByRole('region', { name: '期間收支總覽' }));
    expect(sumTotals(monthTxs)).toMatchObject({ income: 50000, expense: 1300 });
    expect(totals.getByText('+48,700')).toBeInTheDocument();
    expect(totals.getByText('儲蓄率 97.4%・收入減支出')).toBeInTheDocument();
    expect(totals.getByText('50,000')).toBeInTheDocument();
    expect(totals.getByText('1,300')).toBeInTheDocument();
  });

  it('lists where the money went under the Sankey, with links into 明細', async () => {
    const user = renderPage();
    await waitFor(() => expect(distribution().getByText('看明細')).toBeInTheDocument());
    await user.click(distribution().getByText('看明細'));
    const rows = distribution()
      .getAllByRole('row')
      .slice(1)
      .map((r) => [...r.querySelectorAll('td')].map((td) => td.textContent).join('|'));
    expect(rows).toEqual([
      '月薪|50,000|100.0%',
      '收入合計|50,000|',
      '交通查看「交通」明細明細|−900|1.8%',
      '捷運|−900|',
      '餐食查看「餐食」明細明細|−400|0.8%',
      '晚餐|−280|',
      '午餐|−120|',
      '結餘|+48,700|97.4%',
    ]);
    expect(distribution().getByRole('link', { name: /查看「餐食」明細/ })).toHaveAttribute(
      'href',
      '/transactions?group=g-food',
    );
  });

  it('draws the year waterfall from each month\'s net in 年 view', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '年' }));
    const wf = within(await screen.findByRole('region', { name: '結餘怎麼累積' }));
    expect(wf.getByRole('img')).toHaveAccessibleName('收支瀑布圖：10 月 +10,800、11 月 +48,700、全年 +59,500');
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

  it('closes a Sankey drill-down when the period changes', async () => {
    class Wide {
      constructor(private cb: ResizeObserverCallback) {}
      observe() {
        this.cb([{ contentRect: { width: 800 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', Wide);
    try {
      const user = renderPage();
      // Visit 年 once so both periods are cached and switching does not remount the chart.
      await distribution().findByRole('button', { name: '看「餐食」的分類' });
      await user.click(screen.getByRole('button', { name: '年' }));
      await distribution().findByRole('button', { name: '看「餐食」的分類' });
      await user.click(screen.getByRole('button', { name: '月' }));
      await user.click(await distribution().findByRole('button', { name: '看「餐食」的分類' }));
      expect(distribution().getByRole('button', { name: '← 全部' })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '年' }));
      await waitFor(() => expect(distribution().getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeInTheDocument());
      expect(distribution().queryByRole('button', { name: '← 全部' })).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('moves every panel to the previous month', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '上個月' }));
    expect(screen.getAllByText('2026 年 10 月').length).toBeGreaterThan(0);
    const budget = within(screen.getByRole('region', { name: '10 月預算' }));
    expect(budget.getByText('已結束')).toBeInTheDocument();
    expect(fetchTransactionsRange).toHaveBeenLastCalledWith('l-personal', '2026-10-01', '2026-10-31');
    expect(await distribution().findByText('這個期間還沒有收支')).toBeInTheDocument();
  });

  it('reports a load failure at the top of the page', async () => {
    renderPage({ seriesError: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線');
  });
});

describe('Month tag spending', () => {
  it('splits the period spending into tags and the rest without changing the total', async () => {
    renderPage();
    const region = await screen.findByRole('region', { name: '標籤花費' });
    await waitFor(() => expect(within(region).getByRole('row', { name: /東京旅行/ })).toHaveTextContent('900'));
    expect(within(region).getByRole('row', { name: /未標籤/ })).toHaveTextContent('400');
    expect(within(region).getByRole('row', { name: /支出合計/ })).toHaveTextContent('1,300');
    expect(within(region).queryByText('退款')).not.toBeInTheDocument();
    expect(within(region).getByRole('link', { name: '東京旅行' })).toHaveAttribute('href', '/month/tags/tokyo');
  });

  it('is absent when nothing in the period is tagged', async () => {
    renderPage();
    await screen.findByRole('region', { name: '標籤花費' });
    await userEvent.click(screen.getByRole('button', { name: '上個月' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '標籤花費' })).not.toBeInTheDocument());
  });
});
