import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { LedgerOutletContext } from '../components/ledgerContext';
import { LocationProbe, makeAuth, makeLedger, makeTag, renderWithProviders } from '../test/fixtures';
import {
  checkIsAdmin,
  fetchAllLedgerTransactions,
  fetchAllowedEmails,
  fetchCategoryGroups,
  fetchEffectiveBudgets,
  fetchRecurringRules,
  fetchTags,
} from '../lib/api';
import { buildTransactionsCsv, downloadCsvFile } from '../lib/csv';
import type { CategoryGroup, BudgetRow, RecurringRule, AllowedEmail } from '../lib/types';
import { Settings } from './Settings';

vi.mock('../lib/api', () => ({
  checkIsAdmin: vi.fn(),
  fetchAllLedgerTransactions: vi.fn(),
  fetchAllowedEmails: vi.fn(),
  fetchCategoryGroups: vi.fn(),
  fetchEffectiveBudgets: vi.fn(),
  fetchRecurringRules: vi.fn(),
  fetchTags: vi.fn(),
}));

vi.mock('../lib/csv', () => ({
  buildTransactionsCsv: vi.fn(() => 'csv-body'),
  downloadCsvFile: vi.fn(),
}));

function makeGroup(id: string, archived = false): CategoryGroup {
  return {
    id,
    ledger_id: 'l-personal',
    name: `群組 ${id}`,
    kind: 'expense',
    color: 'g1',
    sort_order: 10,
    archived_at: archived ? '2026-10-01T00:00:00Z' : null,
  };
}

function renderSettings({
  isAdmin = false,
  isOffline = false,
  ledgers = [makeLedger(), makeLedger({ id: 'l-family', name: '家庭', kind: 'shared' })],
  signOut = vi.fn(async () => {}),
} = {}) {
  vi.mocked(checkIsAdmin).mockResolvedValue(isAdmin);
  vi.mocked(fetchCategoryGroups).mockResolvedValue([
    makeGroup('g1'),
    makeGroup('g2'),
    makeGroup('g3', true),
  ]);
  vi.mocked(fetchEffectiveBudgets).mockResolvedValue([
    { id: 'b1', ledger_id: 'l-personal', group_id: null, category_id: null, amount: 30000, effective_from: '2026-11-01', created_at: '' },
    { id: 'b2', ledger_id: 'l-personal', group_id: 'g1', category_id: null, amount: 8000, effective_from: '2026-11-01', created_at: '' },
  ] as BudgetRow[]);
  vi.mocked(fetchRecurringRules).mockResolvedValue([
    { id: 'r1' } as RecurringRule,
  ]);
  vi.mocked(fetchTags).mockResolvedValue([makeTag(), makeTag({ id: 'old', archived_at: '2026-01-01' })]);
  vi.mocked(fetchAllowedEmails).mockResolvedValue([
    { email: 'self@example.com', is_admin: true, created_at: '' },
    { email: 'mom@example.com', is_admin: false, created_at: '' },
  ] as AllowedEmail[]);
  vi.mocked(fetchAllLedgerTransactions).mockResolvedValue([]);

  const ledgerCtx: LedgerOutletContext = {
    ledgers,
    currentLedger: ledgers[0] ?? null,
    setLedgerId: vi.fn(),
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline,
  };
  const auth = makeAuth({ signOut });

  return {
    signOut,
    ...renderWithProviders(
      <>
        <Routes>
          <Route element={<Outlet context={ledgerCtx} />}>
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="/login" element={<p>login-page</p>} />
        </Routes>
        <LocationProbe />
      </>,
      { route: '/settings', auth },
    ),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  let meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'color-scheme');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', 'light dark');
});

describe('Settings', () => {
  it('renders three groups with live counts and hides whitelist for non-admins', async () => {
    renderSettings({ isAdmin: false });

    expect(screen.getByRole('heading', { name: '設定' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '目前帳本：個人帳本' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '帳本與成員' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '其他' })).toBeInTheDocument();

    expect(await screen.findByText('2 個群組')).toBeInTheDocument();
    expect(screen.getByText('2 項')).toBeInTheDocument();
    expect(screen.getByText('1 項')).toBeInTheDocument();
    expect(screen.getByText('2 本')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: /^預算/ })).toHaveAttribute('href', '/settings/budgets');
    expect(screen.getByRole('link', { name: /^分類/ })).toHaveAttribute('href', '/settings/categories');
    expect(screen.getByRole('link', { name: /週期性項目/ })).toHaveAttribute('href', '/settings/recurring');
    expect(screen.getByRole('link', { name: /帳本管理/ })).toHaveAttribute('href', '/settings/ledgers');
    expect(screen.queryByRole('link', { name: /白名單/ })).not.toBeInTheDocument();
  });

  it('shows whitelist row with usage count for admins', async () => {
    renderSettings({ isAdmin: true });

    const link = await screen.findByRole('link', { name: /白名單/ });
    expect(link).toHaveAttribute('href', '/settings/whitelist');
    expect(await screen.findByText('2 / 5')).toBeInTheDocument();
  });

  it('expands theme selector and switches appearance to dark', async () => {
    const user = userEvent.setup();
    renderSettings();

    const themeBtn = screen.getByRole('button', { name: /外觀/ });
    expect(themeBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(themeBtn);
    expect(themeBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: '深色' }));
    expect(document.querySelector('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
    expect(themeBtn).toHaveTextContent('深色');
  });

  it('exports CSV and disables export when offline', async () => {
    const user = userEvent.setup();
    const { unmount } = renderSettings();

    await user.click(screen.getByRole('button', { name: /匯出 CSV/ }));
    expect(await screen.findByRole('status')).toHaveTextContent('已匯出「個人帳本」共 0 筆交易。');
    expect(fetchAllLedgerTransactions).toHaveBeenCalledWith('l-personal');
    expect(buildTransactionsCsv).toHaveBeenCalled();
    expect(downloadCsvFile).toHaveBeenCalled();

    unmount();
    renderSettings({ isOffline: true });
    expect(screen.getByRole('button', { name: /匯出 CSV/ })).toBeDisabled();
  });

  it('signs out and navigates to /login', async () => {
    const user = userEvent.setup();
    const { signOut } = renderSettings();

    await user.click(screen.getByRole('button', { name: /登出/ }));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalled();
      expect(screen.getByTestId('pathname')).toHaveTextContent('/login');
    });
  });
});

describe('Settings tags', () => {
  it('links to tag management with the active count', async () => {
    renderSettings();
    const row = screen.getByRole('link', { name: /標籤/ });
    expect(row).toHaveAttribute('href', '/settings/tags');
    await waitFor(() => expect(row).toHaveTextContent('1 個'));
  });
});
