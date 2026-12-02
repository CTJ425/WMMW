import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { useLedger } from './ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import { fetchLedgers, runLedgerRecurringRules } from '../lib/api';

vi.mock('../lib/api', () => ({
  fetchLedgers: vi.fn(),
  runLedgerRecurringRules: vi.fn(),
}));

const personal = makeLedger();
const family = makeLedger({ id: 'l-family', name: '家庭', kind: 'shared', my_role: 'member' });

const OutletProbe = () => {
  const { currentLedger, isOffline } = useLedger();
  return (
    <p data-testid="outlet">
      {currentLedger?.name ?? ''}|{String(isOffline)}
    </p>
  );
};

function renderLayout(route = '/') {
  vi.mocked(fetchLedgers).mockResolvedValue([personal, family]);
  vi.mocked(runLedgerRecurringRules).mockResolvedValue(0);
  return renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route path="*" element={<OutletProbe />} />
      </Route>
    </Routes>,
    { route },
  );
}

describe('Layout', () => {
  it('shows the app version once (S1-12 regression)', async () => {
    renderLayout();
    expect(await screen.findByText('v0.0.0-test')).toBeInTheDocument();
  });
});
