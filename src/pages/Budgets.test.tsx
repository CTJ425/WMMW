import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { LedgerOutletContext } from '../components/ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import {
  deleteBudget,
  fetchCategories,
  fetchCategoryGroups,
  fetchEffectiveBudgets,
  upsertBudget,
} from '../lib/api';
import type { BudgetRow, CategoryGroup, CategoryWithGroup } from '../lib/types';
import { Budgets } from './Budgets';

vi.mock('../lib/api', () => ({
  deleteBudget: vi.fn(),
  fetchCategories: vi.fn(),
  fetchCategoryGroups: vi.fn(),
  fetchEffectiveBudgets: vi.fn(),
  upsertBudget: vi.fn(),
}));

const foodGroup: CategoryGroup = {
  id: 'g-food',
  ledger_id: 'l-personal',
  name: '餐食',
  kind: 'expense',
  color: 'g1',
  sort_order: 10,
  archived_at: null,
};

const lunchCat: CategoryWithGroup = {
  id: 'c-lunch',
  ledger_id: 'l-personal',
  group_id: 'g-food',
  name: '午餐',
  sort_order: 10,
  archived_at: null,
  group: foodGroup,
};

const budgets: BudgetRow[] = [
  {
    id: 'b-total',
    ledger_id: 'l-personal',
    group_id: null,
    category_id: null,
    amount: 30000,
    effective_from: '2026-10-01',
    created_at: '',
  },
  {
    id: 'b-food',
    ledger_id: 'l-personal',
    group_id: 'g-food',
    category_id: null,
    amount: 8000,
    effective_from: '2026-11-01',
    created_at: '',
  },
];

function renderBudgets() {
  vi.mocked(fetchCategoryGroups).mockResolvedValue([foodGroup]);
  vi.mocked(fetchCategories).mockResolvedValue([lunchCat]);
  vi.mocked(fetchEffectiveBudgets).mockResolvedValue(budgets);
  vi.mocked(upsertBudget).mockResolvedValue(undefined);
  vi.mocked(deleteBudget).mockResolvedValue(undefined);

  const ledger = makeLedger();
  const ledgerCtx: LedgerOutletContext = {
    ledgers: [ledger],
    currentLedger: ledger,
    setLedgerId: vi.fn(),
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline: false,
  };

  return renderWithProviders(
    <Routes>
      <Route element={<Outlet context={ledgerCtx} />}>
        <Route path="/settings/budgets" element={<Budgets />} />
      </Route>
    </Routes>,
    { route: '/settings/budgets' },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-11-28T09:00:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Budgets', () => {
  it('shows effective budgets, allows moving to next month, and saves/deletes budgets', async () => {
    const user = userEvent.setup();
    renderBudgets();

    expect(screen.getByRole('link', { name: '返回設定' })).toHaveAttribute('href', '/settings');
    expect(await screen.findByText('NT$ 30,000')).toBeInTheDocument();
    expect(screen.getByText('NT$ 8,000')).toBeInTheDocument();

    const nextBtn = screen.getByRole('button', { name: '下個月' });
    expect(nextBtn).toBeEnabled();
    await user.click(nextBtn);
    expect(screen.getByText('2026 年 12 月')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('預算對象'), 'group:g-food');
    await user.type(screen.getByLabelText('金額（NT$）'), '9500');
    await user.click(screen.getByRole('button', { name: '儲存預算' }));

    await waitFor(() => {
      expect(upsertBudget).toHaveBeenCalledWith({
        ledger_id: 'l-personal',
        group_id: 'g-food',
        category_id: null,
        amount: 9500,
        effective_from: '2026-12-01',
      });
    });

    const removeBtns = screen.getAllByRole('button', { name: '移除' });
    await user.click(removeBtns[0]);
    await waitFor(() => {
      expect(deleteBudget).toHaveBeenCalledWith('b-total');
    });
  });
});
