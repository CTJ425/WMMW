import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { AppRoutes } from './AppRoutes';
import { LocationProbe, makeAuth, makeLedger, renderWithProviders } from './test/fixtures';
import { fetchLedgers, runLedgerRecurringRules } from './lib/api';
import type { AuthContextType } from './auth/context';

vi.mock('./lib/api', () => ({
  fetchLedgers: vi.fn(),
  runLedgerRecurringRules: vi.fn(),
}));

vi.mock('./pages/Home', async () => (await import('./test/pageStub')).pageStub('Home'));
vi.mock('./pages/Transactions', async () => (await import('./test/pageStub')).pageStub('Transactions'));
vi.mock('./pages/Categories', async () => (await import('./test/pageStub')).pageStub('Categories'));
vi.mock('./pages/Budgets', async () => (await import('./test/pageStub')).pageStub('Budgets'));
vi.mock('./pages/Charts', async () => (await import('./test/pageStub')).pageStub('Charts'));
vi.mock('./pages/Month', async () => (await import('./test/pageStub')).pageStub('Month'));
vi.mock('./pages/Settings', async () => (await import('./test/pageStub')).pageStub('Settings'));
vi.mock('./pages/LedgersSettings', async () => (await import('./test/pageStub')).pageStub('LedgersSettings'));
vi.mock('./pages/WhitelistSettings', async () => (await import('./test/pageStub')).pageStub('WhitelistSettings'));
vi.mock('./pages/RecurringSettings', async () => (await import('./test/pageStub')).pageStub('RecurringSettings'));
vi.mock('./pages/Login', async () => (await import('./test/pageStub')).pageStub('Login'));
vi.mock('./pages/NotFound', async () => (await import('./test/pageStub')).pageStub('NotFound'));

function renderRoutes(route: string, auth: AuthContextType = makeAuth()) {
  vi.mocked(fetchLedgers).mockResolvedValue([makeLedger()]);
  vi.mocked(runLedgerRecurringRules).mockResolvedValue(0);
  return renderWithProviders(
    <>
      <AppRoutes />
      <LocationProbe />
    </>,
    { route, auth },
  );
}

describe('AppRoutes', () => {
  it('sends /charts to /month (S2-1)', async () => {
    renderRoutes('/charts');
    expect(await screen.findByRole('heading', { name: 'Month' })).toBeInTheDocument();
    expect(screen.getByTestId('pathname')).toHaveTextContent('/month');
  });

  it('sends /budgets to /month (S2-2)', async () => {
    renderRoutes('/budgets');
    await screen.findByRole('heading', { name: 'Month' });
    expect(screen.getByTestId('pathname')).toHaveTextContent('/month');
  });

  it('keeps budget editing reachable at /settings/budgets (S2-3)', async () => {
    renderRoutes('/settings/budgets');
    expect(await screen.findByRole('heading', { name: 'Budgets' })).toBeInTheDocument();
    expect(screen.getByTestId('pathname')).toHaveTextContent('/settings/budgets');
  });

  it('still redirects /categories to /settings/categories (S2-4 regression)', async () => {
    renderRoutes('/categories');
    await screen.findByRole('heading', { name: 'Categories' });
    expect(screen.getByTestId('pathname')).toHaveTextContent('/settings/categories');
  });

  it('sends a signed-out visitor to /login (S2-5 regression)', async () => {
    renderRoutes('/month', makeAuth({ session: null }));
    await screen.findByRole('heading', { name: 'Login' });
    expect(screen.getByTestId('pathname')).toHaveTextContent('/login');
  });
});
