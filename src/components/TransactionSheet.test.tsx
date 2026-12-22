import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransactionSheet } from './TransactionSheet';
import { deleteTransaction, fetchCategories, fetchTags, updateTransaction } from '../lib/api';
import { makeLedger, makeTag, makeTx, renderWithProviders } from '../test/fixtures';
import type { CategoryGroup, CategoryWithGroup } from '../lib/types';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCategories: vi.fn(),
  fetchTags: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}));

const personal = makeLedger();
const family = makeLedger({ id: 'l-family', name: '家庭', kind: 'shared', member_count: 4 });

function group(id: string, ledger: string, name: string, kind: 'expense' | 'income', archived = false): CategoryGroup {
  return { id, ledger_id: ledger, name, kind, color: 'g1', sort_order: 0, archived_at: archived ? '2026-01-01' : null };
}
function cat(id: string, name: string, g: CategoryGroup, archived = false): CategoryWithGroup {
  return { id, ledger_id: g.ledger_id, group_id: g.id, name, sort_order: 0, archived_at: archived ? '2026-01-01' : null, group: g };
}

const food = group('g-food', 'l-personal', '餐食', 'expense');
const move = group('g-move', 'l-personal', '交通', 'expense');
const salary = group('g-salary', 'l-personal', '薪資', 'income');
const personalCats = [
  cat('c-lunch', '午餐', food),
  cat('c-old', '早午餐', food, true),
  cat('c-gone', '舊分類', food, true),
  cat('c-mrt', '捷運', move),
  cat('c-pay', '月薪', salary),
];
const familyFood = group('g-ffood', 'l-family', '家用餐食', 'expense');
const familyCats = [cat('c-groc', '買菜', familyFood)];

const tx = makeTx({ id: 't-1', amount: 1200, note: '便當', occurred_on: '2026-11-27' });

const tags = [makeTag(), makeTag({ id: 'tag-old', name: '舊旅行', archived_at: '2026-01-01' })];

function setup(overrides: { transaction?: typeof tx; ledgers?: typeof personal[] } = {}) {
  vi.mocked(fetchCategories).mockImplementation(async (id) => (id === 'l-family' ? familyCats : personalCats));
  vi.mocked(fetchTags).mockImplementation(async (id) => (id === 'l-family' ? [] : tags));
  vi.mocked(updateTransaction).mockResolvedValue();
  vi.mocked(deleteTransaction).mockResolvedValue();
  const onClose = vi.fn();
  renderWithProviders(
    <TransactionSheet
      transaction={overrides.transaction ?? tx}
      ledgers={overrides.ledgers ?? [personal, family]}
      onClose={onClose}
    />,
  );
  return { onClose, user: userEvent.setup() };
}

const categorySelect = () => screen.getByRole('combobox', { name: '分類' });

describe('TransactionSheet', () => {
  it('opens as a modal dialog filled with the transaction (B1)', async () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: '編輯交易' });
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByRole('textbox', { name: /金額/ })).toHaveValue('1,200');
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    expect(screen.getByLabelText('日期')).toHaveValue('2026-11-27');
    expect(screen.getByRole('textbox', { name: '備註' })).toHaveValue('便當');
  });

  it('groups categories by kind and keeps only the current archived one (B2)', async () => {
    setup({ transaction: { ...tx, category_id: 'c-old', category_name: '早午餐' } });
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 早午餐（已封存）'));
    const expense = within(categorySelect()).getByRole('group', { name: '支出' });
    const income = within(categorySelect()).getByRole('group', { name: '收入' });
    expect(within(expense).getAllByRole('option').map((o) => o.textContent)).toEqual([
      '餐食 · 午餐',
      '餐食 · 早午餐（已封存）',
      '交通 · 捷運',
    ]);
    expect(within(income).getAllByRole('option').map((o) => o.textContent)).toEqual(['薪資 · 月薪']);
    expect(screen.queryByRole('option', { name: /舊分類/ })).not.toBeInTheDocument();
  });

  it('saves the edited fields and closes (B3)', async () => {
    const { onClose, user } = setup();
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    const amount = screen.getByRole('textbox', { name: /金額/ });
    await user.clear(amount);
    await user.type(amount, '85');
    await user.selectOptions(categorySelect(), '交通 · 捷運');
    await user.clear(screen.getByRole('textbox', { name: '備註' }));
    await user.type(screen.getByRole('textbox', { name: '備註' }), '回家');
    await user.click(screen.getByRole('button', { name: '儲存變更' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateTransaction).toHaveBeenCalledWith('t-1', {
      ledger_id: 'l-personal',
      category_id: 'c-mrt',
      amount: 85,
      occurred_on: '2026-11-27',
      note: '回家',
      tag_id: null,
    });
  });

  it('accepts digits only and blocks saving an empty amount (B4)', async () => {
    const { user } = setup();
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    const amount = screen.getByRole('textbox', { name: /金額/ });
    await user.clear(amount);
    expect(screen.getByRole('button', { name: '儲存變更' })).toBeDisabled();
    await user.type(amount, '1a2,3');
    expect(amount).toHaveValue('123');
    expect(screen.getByRole('button', { name: '儲存變更' })).toBeEnabled();
  });

  it('clears the category when the ledger changes (B5)', async () => {
    const { onClose, user } = setup();
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    await user.selectOptions(screen.getByRole('combobox', { name: '帳本' }), '家庭（共用）');
    expect(categorySelect()).toHaveDisplayValue('選擇分類');
    expect(screen.getByRole('button', { name: '儲存變更' })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('option', { name: '家用餐食 · 買菜' })).toBeInTheDocument());
    await user.selectOptions(categorySelect(), '家用餐食 · 買菜');
    await user.click(screen.getByRole('button', { name: '儲存變更' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateTransaction).toHaveBeenCalledWith(
      't-1',
      expect.objectContaining({ ledger_id: 'l-family', category_id: 'c-groc' }),
    );
  });

  it('changes and removes the tag', async () => {
    const { onClose, user } = setup();
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    const tag = await screen.findByRole('combobox', { name: '標籤' });
    expect(tag).toHaveDisplayValue('無標籤');
    expect(within(tag).queryByRole('option', { name: /舊旅行/ })).not.toBeInTheDocument();
    await user.selectOptions(tag, '東京旅行');
    await user.click(screen.getByRole('button', { name: '儲存變更' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateTransaction).toHaveBeenCalledWith('t-1', expect.objectContaining({ tag_id: 'tag-tokyo' }));
  });

  it('keeps an archived tag that is in use, and drops it when the ledger changes', async () => {
    const { user } = setup({ transaction: { ...tx, tag_id: 'tag-old', tag_name: '舊旅行' } });
    const tag = await screen.findByRole('combobox', { name: '標籤' });
    await waitFor(() => expect(tag).toHaveDisplayValue('舊旅行（已封存）'));
    await user.selectOptions(screen.getByRole('combobox', { name: '帳本' }), '家庭（共用）');
    await user.selectOptions(categorySelect(), await screen.findByRole('option', { name: '家用餐食 · 買菜' }));
    await user.click(screen.getByRole('button', { name: '儲存變更' }));
    await waitFor(() =>
      expect(updateTransaction).toHaveBeenCalledWith('t-1', expect.objectContaining({ ledger_id: 'l-family', tag_id: null })),
    );
  });

  it('has no tag field in a ledger without tags', async () => {
    vi.mocked(fetchTags).mockResolvedValue([]);
    setup({ ledgers: [family], transaction: { ...tx, ledger_id: 'l-family', category_id: 'c-groc' } });
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('家用餐食 · 買菜'));
    expect(screen.queryByRole('combobox', { name: '標籤' })).not.toBeInTheDocument();
  });

  it('has no ledger field with a single ledger (B5)', () => {
    setup({ ledgers: [personal] });
    expect(screen.queryByRole('combobox', { name: '帳本' })).not.toBeInTheDocument();
  });

  it('asks once more before deleting (B6)', async () => {
    const { onClose, user } = setup();
    await user.click(screen.getByRole('button', { name: '刪除' }));
    expect(deleteTransaction).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '確定刪除？' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(deleteTransaction).toHaveBeenCalledWith('t-1');
  });

  it('keeps the sheet open with a message when the network fails (B7)', async () => {
    const { onClose, user } = setup();
    vi.mocked(updateTransaction).mockRejectedValue(new TypeError('Failed to fetch'));
    await waitFor(() => expect(categorySelect()).toHaveDisplayValue('餐食 · 午餐'));
    await user.click(screen.getByRole('button', { name: '儲存變更' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線，修改內容已保留');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on Escape and from the close button (B8)', async () => {
    const { onClose, user } = setup();
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '關閉' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
