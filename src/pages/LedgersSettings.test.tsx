import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { LedgerOutletContext } from '../components/ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import {
  addLedgerMember,
  createSharedLedger,
  deleteLedger,
  fetchLedgerMembers,
  fetchProfiles,
  removeLedgerMember,
  renameLedger,
} from '../lib/api';
import { LedgersSettings } from './LedgersSettings';

vi.mock('../lib/api', () => ({
  addLedgerMember: vi.fn(),
  createSharedLedger: vi.fn(),
  deleteLedger: vi.fn(),
  fetchLedgerMembers: vi.fn(),
  fetchProfiles: vi.fn(),
  removeLedgerMember: vi.fn(),
  renameLedger: vi.fn(),
}));

const personal = makeLedger();
const family = makeLedger({
  id: 'l-family',
  name: '家庭',
  kind: 'shared',
  my_role: 'owner',
  member_count: 2,
});

function renderLedgers() {
  vi.mocked(fetchProfiles).mockResolvedValue([
    { user_id: 'u-self', email: 'self@example.com', display_name: '我' },
    { user_id: 'u-mom', email: 'mom@example.com', display_name: '媽媽' },
    { user_id: 'u-dad', email: 'dad@example.com', display_name: '爸爸' },
  ]);
  vi.mocked(fetchLedgerMembers).mockImplementation(async (ledgerId) =>
    ledgerId === 'l-family'
      ? [
          { ledger_id: 'l-family', user_id: 'u-self', role: 'owner', created_at: '', profile: { user_id: 'u-self', email: 'self@example.com', display_name: '我' } },
          { ledger_id: 'l-family', user_id: 'u-mom', role: 'member', created_at: '', profile: { user_id: 'u-mom', email: 'mom@example.com', display_name: '媽媽' } },
        ]
      : [
          { ledger_id: 'l-personal', user_id: 'u-self', role: 'owner', created_at: '', profile: { user_id: 'u-self', email: 'self@example.com', display_name: '我' } },
        ],
  );
  vi.mocked(createSharedLedger).mockResolvedValue(
    makeLedger({ id: 'l-trip', name: '旅遊', kind: 'shared' }),
  );
  vi.mocked(renameLedger).mockResolvedValue(undefined);
  vi.mocked(deleteLedger).mockResolvedValue(undefined);
  vi.mocked(addLedgerMember).mockResolvedValue(undefined);
  vi.mocked(removeLedgerMember).mockResolvedValue(undefined);

  const setLedgerId = vi.fn();
  const ledgerCtx: LedgerOutletContext = {
    ledgers: [personal, family],
    currentLedger: personal,
    setLedgerId,
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline: false,
  };

  return {
    setLedgerId,
    ...renderWithProviders(
      <Routes>
        <Route element={<Outlet context={ledgerCtx} />}>
          <Route path="/settings/ledgers" element={<LedgersSettings />} />
        </Route>
      </Routes>,
      { route: '/settings/ledgers' },
    ),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LedgersSettings', () => {
  it('renders ledgers, manages shared ledger members, renames, deletes with confirmation, and creates shared ledger', async () => {
    const user = userEvent.setup();
    const { setLedgerId } = renderLedgers();

    expect(screen.getByRole('link', { name: '返回設定' })).toHaveAttribute('href', '/settings');
    expect(screen.getByText('個人帳本')).toBeInTheDocument();
    expect(screen.getByText('家庭')).toBeInTheDocument();
    expect(await screen.findByText('媽媽')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('為 家庭 選擇要加入的家人'), 'u-dad');
    await user.click(screen.getByRole('button', { name: '加入成員' }));
    await waitFor(() => {
      expect(addLedgerMember).toHaveBeenCalledWith('l-family', 'u-dad');
    });

    await user.click(screen.getByRole('button', { name: '移除' }));
    await waitFor(() => {
      expect(removeLedgerMember).toHaveBeenCalledWith('l-family', 'u-mom');
    });

    await user.click(screen.getByRole('button', { name: '改名' }));
    const renameInput = screen.getByLabelText('修改帳本名稱');
    await user.clear(renameInput);
    await user.type(renameInput, '家計');
    await user.click(screen.getByRole('button', { name: '儲存' }));
    await waitFor(() => {
      expect(renameLedger).toHaveBeenCalledWith('l-family', '家計');
    });

    await user.click(screen.getByRole('button', { name: '刪除' }));
    await user.click(screen.getByRole('button', { name: '確認刪除' }));
    await waitFor(() => {
      expect(deleteLedger).toHaveBeenCalledWith('l-family');
    });

    await user.type(screen.getByLabelText('共用帳本名稱'), '旅遊');
    await user.click(screen.getByRole('button', { name: '建立共用帳本' }));
    await waitFor(() => {
      expect(createSharedLedger).toHaveBeenCalledWith('旅遊');
      expect(setLedgerId).toHaveBeenCalledWith('l-trip');
    });
  });
});
