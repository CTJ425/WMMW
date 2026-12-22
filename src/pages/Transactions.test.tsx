import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { Transactions } from './Transactions';
import { fetchCategories, fetchTransactionsRange } from '../lib/api';
import { makeLedger, makeTx, renderWithProviders } from '../test/fixtures';
import type { LedgerOutletContext } from '../components/ledgerContext';
import type { Ledger, TransactionWithDetails } from '../lib/types';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCategories: vi.fn(),
  fetchTransactionsRange: vi.fn(),
}));

// Today is Saturday 2026-11-28.
const personal = makeLedger();
const family = makeLedger({ id: 'l-family', name: '家庭', kind: 'shared', member_count: 4 });

const move = { group_id: 'g-move', group_name: '交通', group_color: 'g2' as const };
const salary = { group_id: 'g-salary', group_name: '薪資', group_color: 'g3' as const, kind: 'income' as const };

// Expense 120 + 65 = 185; income 50,000; net +49,815.
const monthTxs: TransactionWithDetails[] = [
  makeTx({ id: 't1', occurred_on: '2026-11-28', category_name: '午餐', amount: 120, note: 'Breakfast 早餐店', creator_name: '小明' }),
  makeTx({ id: 't2', occurred_on: '2026-11-27', category_id: 'c-mrt', category_name: '捷運', amount: 65, ...move }),
  makeTx({ id: 't3', occurred_on: '2026-11-20', category_id: 'c-pay', category_name: '月薪', amount: 50000, ...salary }),
];

function renderPage({
  ledger = personal,
  transactions = monthTxs,
}: { ledger?: Ledger; transactions?: TransactionWithDetails[] } = {}) {
  vi.mocked(fetchCategories).mockResolvedValue([]);
  vi.mocked(fetchTransactionsRange).mockImplementation(async (_id, start) =>
    start === '2026-11-01' ? transactions : [],
  );
  const context: LedgerOutletContext = {
    ledgers: [personal, family],
    currentLedger: ledger,
    setLedgerId: () => {},
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline: false,
  };
  renderWithProviders(
    <Routes>
      <Route element={<Outlet context={context} />}>
        <Route path="/transactions" element={<Transactions />} />
      </Route>
    </Routes>,
    { route: '/transactions' },
  );
  return userEvent.setup();
}

describe('Transactions tag filter', () => {
  it('narrows the list to a tag while the month totals stay whole', async () => {
    const user = renderPage({
      transactions: [
        makeTx({ id: 't1', category_name: '午餐', amount: 120, tag_id: 'tokyo', tag_name: '東京旅行' }),
        makeTx({ id: 't2', category_name: '捷運', amount: 65, ...move }),
      ],
    });
    await waitFor(() => expect(txButtons()).toHaveLength(2));
    expect(txButtons()[0]).toHaveTextContent('東京旅行');
    await user.selectOptions(screen.getByRole('combobox', { name: '標籤篩選' }), '東京旅行');
    expect(txButtons()).toHaveLength(1);
    expect(totals().getByText('185')).toBeInTheDocument();
  });

  it('is absent in a month without tags', async () => {
    renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    expect(screen.queryByRole('combobox', { name: '標籤篩選' })).not.toBeInTheDocument();
  });
});

const totals = () => within(screen.getByRole('group', { name: '月份合計' }));
const txButtons = () => screen.queryAllByRole('button', { name: /午餐|捷運|月薪/ });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Transactions', () => {
  it('shows the title and current month, and cannot move into the future (C1)', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: '明細' })).toBeInTheDocument();
    expect(screen.getByText('2026 年 11 月')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下個月' })).toBeDisabled();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
  });

  it('totals the whole month (C2)', async () => {
    renderPage();
    await waitFor(() => expect(totals().getByText('+49,815')).toBeInTheDocument());
    expect(totals().getByText('185')).toBeInTheDocument();
    expect(totals().getByText('50,000')).toHaveClass('inc');
  });

  it('marks a negative balance with a minus sign (C2)', async () => {
    renderPage({ transactions: [monthTxs[0]] });
    await waitFor(() => expect(totals().getByText('−120')).toBeInTheDocument());
  });

  it('moves to the previous month and back (C3)', async () => {
    const user = renderPage();
    await user.click(screen.getByRole('button', { name: '上個月' }));
    expect(screen.getByText('2026 年 10 月')).toBeInTheDocument();
    expect(fetchTransactionsRange).toHaveBeenLastCalledWith('l-personal', '2026-10-01', '2026-10-31');
    expect(await screen.findByText('這個條件下沒有交易。試著清除篩選或換個月份。')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: '下個月' });
    expect(next).toBeEnabled();
    await user.click(next);
    expect(screen.getByText('2026 年 11 月')).toBeInTheDocument();
  });

  it('filters by group without changing the totals (C4)', async () => {
    const user = renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    const select = screen.getByRole('combobox', { name: '分類篩選' });
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual([
      '全部分類',
      '交通',
      '餐食',
      '薪資',
    ]); // zh-Hant collation orders by stroke count.
    await user.selectOptions(select, '交通');
    expect(txButtons()).toHaveLength(1);
    expect(screen.getByRole('button', { name: /捷運/ })).toBeInTheDocument();
    expect(totals().getByText('+49,815')).toBeInTheDocument();
  });

  it('searches notes and category names, ignoring case (C5)', async () => {
    const user = renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    const search = screen.getByRole('searchbox', { name: '搜尋備註或分類' });
    await user.type(search, 'breakfast');
    expect(txButtons()).toHaveLength(1);
    expect(screen.getByRole('button', { name: /午餐/ })).toBeInTheDocument();
    await user.clear(search);
    await user.type(search, '捷運');
    expect(txButtons()).toHaveLength(1);
    expect(screen.getByRole('button', { name: /捷運/ })).toBeInTheDocument();
  });

  it('shows the empty state when nothing matches (C6)', async () => {
    const user = renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    await user.type(screen.getByRole('searchbox', { name: '搜尋備註或分類' }), '沒有這筆');
    expect(screen.getByText('這個條件下沒有交易。試著清除篩選或換個月份。')).toBeInTheDocument();
  });

  it('opens the edit sheet for a transaction (C7)', async () => {
    const user = renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    await user.click(screen.getByRole('button', { name: /捷運/ }));
    expect(screen.getByRole('dialog', { name: '編輯交易' })).toBeInTheDocument();
  });

  it('shows the recorder only in a shared ledger (C8)', async () => {
    renderPage({ ledger: family });
    await waitFor(() => expect(screen.getByRole('button', { name: /午餐/ })).toHaveTextContent('小明'));
  });

  it('does not show the recorder in a personal ledger (C8)', async () => {
    renderPage();
    await waitFor(() => expect(txButtons()).toHaveLength(3));
    expect(screen.getByRole('button', { name: /午餐/ })).not.toHaveTextContent('小明');
  });

  it('reports a load failure at the top of the page (C9)', async () => {
    vi.mocked(fetchCategories).mockResolvedValue([]);
    renderPage();
    vi.mocked(fetchTransactionsRange).mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '上個月' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線');
  });
});
