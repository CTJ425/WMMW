import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { TagPage } from './TagPage';
import { TagsSettings } from './TagsSettings';
import { createTag, deleteTag, fetchTags, fetchTagSummary, fetchTagTransactions, updateTag } from '../lib/api';
import { makeLedger, makeTag, makeTx, renderWithProviders } from '../test/fixtures';
import type { LedgerOutletContext } from '../components/ledgerContext';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  createTag: vi.fn(),
  deleteTag: vi.fn(),
  fetchTags: vi.fn(),
  fetchTagSummary: vi.fn(),
  fetchTagTransactions: vi.fn(),
  updateTag: vi.fn(),
}));

const tokyo = makeTag({ start_on: '2026-12-18', end_on: '2026-12-24' });

function renderAt(route: string) {
  vi.mocked(fetchTags).mockResolvedValue([tokyo]);
  vi.mocked(fetchTagSummary).mockResolvedValue([
    { tag_id: tokyo.id, tag_name: tokyo.name, expense_total: 12800, income_total: 0, tx_count: 2 },
  ]);
  vi.mocked(fetchTagTransactions).mockResolvedValue([
    makeTx({ id: 't2', amount: 800, occurred_on: '2026-12-20', tag_id: tokyo.id, tag_name: tokyo.name }),
    makeTx({ id: 't1', amount: 12000, occurred_on: '2026-10-05', category_id: 'c-air', category_name: '機票', group_id: 'g-move', group_name: '交通', tag_id: tokyo.id, tag_name: tokyo.name }),
  ]);
  vi.mocked(createTag).mockResolvedValue();
  vi.mocked(updateTag).mockResolvedValue();
  vi.mocked(deleteTag).mockResolvedValue();
  const ledger = makeLedger();
  const context: LedgerOutletContext = {
    ledgers: [ledger],
    currentLedger: ledger,
    setLedgerId: () => {},
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline: false,
  };
  renderWithProviders(
    <Routes>
      <Route element={<Outlet context={context} />}>
        <Route path="/month/tags/:tagId" element={<TagPage />} />
        <Route path="/settings/tags" element={<TagsSettings />} />
      </Route>
    </Routes>,
    { route },
  );
  return userEvent.setup();
}

describe('TagPage', () => {
  it('adds up every month and breaks the total down by category', async () => {
    renderAt(`/month/tags/${tokyo.id}`);
    const totals = await screen.findByRole('region', { name: '標籤合計' });
    expect(totals).toHaveTextContent('12,800');
    expect(totals).toHaveTextContent('所有月份合計・2026/12/18 – 2026/12/24');
    const spend = screen.getByRole('region', { name: '花在哪些分類' });
    expect(within(spend).getByRole('row', { name: /交通/ })).toHaveTextContent('93.8%');
    const list = screen.getByRole('region', { name: '每日明細' });
    expect(list).toHaveTextContent('12/20');
    expect(list).toHaveTextContent('10/5');
  });

  it('says so when the current ledger does not have the tag', async () => {
    renderAt('/month/tags/elsewhere');
    expect(await screen.findByText('「個人帳本」沒有這個標籤')).toBeInTheDocument();
    expect(fetchTagTransactions).not.toHaveBeenCalled();
  });
});

describe('TagsSettings', () => {
  const row = () => screen.findByRole('group', { name: '東京旅行' });

  it('lists each tag with its dates and all-time total', async () => {
    renderAt('/settings/tags');
    await waitFor(async () => expect(await row()).toHaveTextContent('12,800'));
    expect(await row()).toHaveTextContent('2026/12/18 – 2026/12/24 · 2 筆');
  });

  it('creates a tag, asking for both dates or neither', async () => {
    const user = renderAt('/settings/tags');
    const form = screen.getByRole('form', { name: '新增標籤' });
    const submit = within(form).getByRole('button', { name: '新增標籤' });
    await user.type(within(form).getByLabelText('名稱'), ' 沖繩 ');
    fireEvent.change(within(form).getByLabelText('開始日期（選填）'), { target: { value: '2027-02-10' } });
    expect(submit).toBeDisabled();
    fireEvent.change(within(form).getByLabelText('結束日期（選填）'), { target: { value: '2027-02-09' } });
    expect(submit).toBeDisabled();
    fireEvent.change(within(form).getByLabelText('結束日期（選填）'), { target: { value: '2027-02-14' } });
    await user.click(submit);
    await waitFor(() =>
      expect(createTag).toHaveBeenCalledWith({
        ledger_id: 'l-personal',
        name: '沖繩',
        start_on: '2027-02-10',
        end_on: '2027-02-14',
      }),
    );
  });

  it('renames, archives, and deletes only after a second confirmation', async () => {
    const user = renderAt('/settings/tags');
    await user.click(within(await row()).getByRole('button', { name: '編輯' }));
    const form = screen.getByRole('form', { name: '編輯「東京旅行」' });
    await user.clear(within(form).getByLabelText('名稱'));
    await user.type(within(form).getByLabelText('名稱'), '東京');
    await user.click(within(form).getByRole('button', { name: '儲存' }));
    await waitFor(() =>
      expect(updateTag).toHaveBeenCalledWith(tokyo.id, { name: '東京', start_on: '2026-12-18', end_on: '2026-12-24' }),
    );
    await user.click(within(await row()).getByRole('button', { name: '封存' }));
    await waitFor(() =>
      expect(updateTag).toHaveBeenLastCalledWith(tokyo.id, { archived_at: expect.any(String) }),
    );
    await user.click(within(await row()).getByRole('button', { name: '刪除' }));
    expect(deleteTag).not.toHaveBeenCalled();
    await user.click(within(await row()).getByRole('button', { name: '確定刪除' }));
    await waitFor(() => expect(deleteTag).toHaveBeenCalledWith(tokyo.id));
  });
});
