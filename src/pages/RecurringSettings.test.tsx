import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { LedgerOutletContext } from '../components/ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import {
  createRecurringRule,
  deleteRecurringRule,
  fetchCategories,
  fetchRecurringRules,
  runLedgerRecurringRules,
  updateRecurringRule,
} from '../lib/api';
import type { CategoryGroup, CategoryWithGroup, RecurringRule } from '../lib/types';
import { RecurringSettings } from './RecurringSettings';

vi.mock('../lib/api', () => ({
  createRecurringRule: vi.fn(),
  deleteRecurringRule: vi.fn(),
  fetchCategories: vi.fn(),
  fetchRecurringRules: vi.fn(),
  runLedgerRecurringRules: vi.fn(),
  updateRecurringRule: vi.fn(),
}));

const homeGroup: CategoryGroup = {
  id: 'g-home',
  ledger_id: 'l-personal',
  name: '居住',
  kind: 'expense',
  color: 'g3',
  sort_order: 10,
  archived_at: null,
};

const rentCat: CategoryWithGroup = {
  id: 'c-rent',
  ledger_id: 'l-personal',
  group_id: 'g-home',
  name: '房租',
  sort_order: 10,
  archived_at: null,
  group: homeGroup,
};

const rule: RecurringRule = {
  id: 'r-1',
  ledger_id: 'l-personal',
  category_id: 'c-rent',
  amount: 15000,
  note: '台北套房',
  frequency: 'monthly',
  start_on: '2026-01-01',
  end_on: null,
  next_run_on: '2026-12-01',
  active: true,
  created_by: 'u-self',
  created_at: '',
};

function renderRecurring() {
  vi.mocked(fetchCategories).mockResolvedValue([rentCat]);
  vi.mocked(fetchRecurringRules).mockResolvedValue([rule]);
  vi.mocked(createRecurringRule).mockResolvedValue(rule);
  vi.mocked(updateRecurringRule).mockResolvedValue(undefined);
  vi.mocked(deleteRecurringRule).mockResolvedValue(undefined);
  vi.mocked(runLedgerRecurringRules).mockResolvedValue(2);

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
        <Route path="/settings/recurring" element={<RecurringSettings />} />
      </Route>
    </Routes>,
    { route: '/settings/recurring' },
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

describe('RecurringSettings', () => {
  it('lists rules, runs due items, toggles active, deletes, and creates a rule', async () => {
    const user = userEvent.setup();
    renderRecurring();

    expect(screen.getByRole('link', { name: '返回設定' })).toHaveAttribute('href', '/settings');
    expect(await screen.findByText(/台北套房/)).toBeInTheDocument();
    expect(screen.getByText('15,000')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '立即補齊' }));
    expect(await screen.findByRole('status')).toHaveTextContent('已補齊並產生 2 筆到期交易。');

    await user.click(screen.getByRole('button', { name: '暫停' }));
    await waitFor(() => {
      expect(updateRecurringRule).toHaveBeenCalledWith('r-1', { active: false });
    });

    await user.click(screen.getByRole('button', { name: '刪除' }));
    await waitFor(() => {
      expect(deleteRecurringRule).toHaveBeenCalledWith('r-1');
    });

    await user.type(screen.getByLabelText('金額（NT$）'), '1200');
    await user.type(screen.getByLabelText('備註（選填）'), '網路費');
    await user.click(screen.getByRole('button', { name: '新增週期性項目' }));

    await waitFor(() => {
      expect(createRecurringRule).toHaveBeenCalledWith(
        expect.objectContaining({
          ledger_id: 'l-personal',
          category_id: 'c-rent',
          amount: 1200,
          note: '網路費',
          frequency: 'monthly',
        }),
      );
    });
  });
});
