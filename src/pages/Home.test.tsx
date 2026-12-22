import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { Home } from './Home';
import {
  createTransaction,
  deleteTransaction,
  fetchCategories,
  fetchEffectiveBudgets,
  fetchTags,
  fetchTransactionsRange,
} from '../lib/api';
import { makeLedger, makeTag, makeTx, renderWithProviders } from '../test/fixtures';
import type { LedgerOutletContext } from '../components/ledgerContext';
import type {
  BudgetRow,
  CategoryGroup,
  CategoryWithGroup,
  Ledger,
  Tag,
  TransactionRow,
  TransactionWithDetails,
} from '../lib/types';

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  fetchCategories: vi.fn(),
  fetchTransactionsRange: vi.fn(),
  fetchEffectiveBudgets: vi.fn(),
  fetchTags: vi.fn(),
  createTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
}));

// ---------- Fixtures (today is Saturday 2026-11-28) ----------

const personal = makeLedger();
const family = makeLedger({ id: 'l-family', name: '家庭', kind: 'shared', member_count: 4 });

function group(id: string, name: string, kind: 'expense' | 'income', color: CategoryGroup['color'], sort = 0): CategoryGroup {
  return { id, ledger_id: 'l-personal', name, kind, color, sort_order: sort, archived_at: null };
}

const food = group('g-food', '餐食', 'expense', 'g1', 0);
const move = group('g-move', '交通', 'expense', 'g2', 1);
const home = group('g-home', '居住', 'expense', 'g3', 2);
const fun = group('g-fun', '娛樂', 'expense', 'g4', 3);
const salary = group('g-salary', '薪資', 'income', 'g3', 4);

function cat(id: string, name: string, g: CategoryGroup, archived = false): CategoryWithGroup {
  return {
    id,
    ledger_id: 'l-personal',
    group_id: g.id,
    name,
    sort_order: 0,
    archived_at: archived ? '2026-01-01T00:00:00Z' : null,
    group: g,
  };
}

const categories = [
  cat('c-lunch', '午餐', food),
  cat('c-dinner', '晚餐', food),
  cat('c-old', '舊分類', food, true),
  cat('c-mrt', '捷運', move),
  cat('c-home', '房租', home),
  cat('c-fun', '電影', fun),
  cat('c-pay', '薪資', salary),
];

function budget(id: string, amount: number, scope: { group_id?: string; category_id?: string } = {}): BudgetRow {
  return {
    id,
    ledger_id: 'l-personal',
    group_id: scope.group_id ?? null,
    category_id: scope.category_id ?? null,
    amount,
    effective_from: '2026-11-01',
    created_at: '2026-11-01T00:00:00Z',
  };
}

// Expense total 4,500: food 3,000, move 900, home 400, fun 200; plus one income.
const monthTxs: TransactionWithDetails[] = [
  makeTx({ id: 't1', occurred_on: '2026-11-28', category_id: 'c-lunch', category_name: '午餐', group_id: 'g-food', amount: 1000 }),
  makeTx({ id: 't2', occurred_on: '2026-11-28', category_id: 'c-mrt', category_name: '捷運', group_id: 'g-move', group_name: '交通', group_color: 'g2', amount: 900 }),
  makeTx({ id: 't3', occurred_on: '2026-11-27', category_id: 'c-dinner', category_name: '晚餐', group_id: 'g-food', amount: 1000 }),
  makeTx({ id: 't4', occurred_on: '2026-11-26', category_id: 'c-dinner', category_name: '晚餐', group_id: 'g-food', amount: 1000 }),
  makeTx({ id: 't5', occurred_on: '2026-11-25', category_id: 'c-home', category_name: '房租', group_id: 'g-home', group_name: '居住', group_color: 'g3', amount: 400 }),
  makeTx({ id: 't6', occurred_on: '2026-11-24', category_id: 'c-fun', category_name: '電影', group_id: 'g-fun', group_name: '娛樂', group_color: 'g4', amount: 200 }),
  makeTx({ id: 't7', occurred_on: '2026-11-20', category_id: 'c-pay', category_name: '薪資', group_id: 'g-salary', group_name: '薪資', kind: 'income', amount: 52000 }),
  makeTx({ id: 't8', occurred_on: '2026-11-03', category_id: 'c-lunch', category_name: '午餐', group_id: 'g-food', amount: 0 }),
];

const totalBudget = budget('b-total', 20000);
// Usage: move 900/1,000 = 90%, food 3,000/5,000 = 60%, fun 200/250 = 80%, home 400/2,000 = 20%.
const groupBudgets = [
  budget('b-food', 5000, { group_id: 'g-food' }),
  budget('b-move', 1000, { group_id: 'g-move' }),
  budget('b-home', 2000, { group_id: 'g-home' }),
  budget('b-fun', 250, { group_id: 'g-fun' }),
];

function savedRow(overrides: Partial<TransactionRow> = {}): TransactionRow {
  return {
    id: 't-new',
    ledger_id: 'l-personal',
    category_id: 'c-lunch',
    amount: 185,
    occurred_on: '2026-11-28',
    note: null,
    created_by: 'u-self',
    recurring_rule_id: null,
    tag_id: null,
    created_at: '2026-11-28T05:00:00Z',
    updated_at: '2026-11-28T05:00:00Z',
    ...overrides,
  };
}

// ---------- Harness ----------

interface Setup {
  budgets?: BudgetRow[];
  transactions?: TransactionWithDetails[];
  categories?: CategoryWithGroup[];
  isOffline?: boolean;
  tags?: Tag[];
}

const LedgerHost = ({ isOffline }: { isOffline: boolean }) => {
  const [current, setCurrent] = useState<Ledger>(personal);
  const context: LedgerOutletContext = {
    ledgers: [personal, family],
    currentLedger: current,
    setLedgerId: () => {},
    isLoadingLedgers: false,
    ledgerError: null,
    isOffline,
  };
  return (
    <>
      <button type="button" onClick={() => setCurrent(family)}>
        test-switch-ledger
      </button>
      <Outlet context={context} />
    </>
  );
};

function renderHome({
  budgets = [totalBudget, ...groupBudgets],
  transactions = monthTxs,
  categories: cats = categories,
  isOffline = false,
  tags = [],
}: Setup = {}) {
  vi.mocked(fetchCategories).mockResolvedValue(cats);
  vi.mocked(fetchTags).mockResolvedValue(tags);
  vi.mocked(fetchTransactionsRange).mockResolvedValue(transactions);
  vi.mocked(fetchEffectiveBudgets).mockResolvedValue(budgets);
  return renderWithProviders(
    <Routes>
      <Route element={<LedgerHost isOffline={isOffline} />}>
        <Route path="/" element={<Home />} />
      </Route>
    </Routes>,
  );
}

const amount = () => screen.getByLabelText('金額');
const saveButton = () => screen.getByRole('button', { name: /^記入/ });
const keypad = () => within(screen.getByRole('group', { name: '數字鍵盤' }));

async function pressKeys(user: ReturnType<typeof userEvent.setup>, keys: string[]) {
  for (const key of keys) await user.click(keypad().getByRole('button', { name: key }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

// ---------- Tests ----------

describe('Home remaining row', () => {
  it('shows what is left of the month budget (B1)', async () => {
    renderHome();
    const row = await screen.findByTestId('remain-row');
    await vi.waitFor(() => expect(row).toHaveTextContent('本月剩餘'));
    expect(row).toHaveTextContent('15,500 / 20,000');
  });

  it('shows the month spending when there is no ledger budget (B2)', async () => {
    renderHome({ budgets: groupBudgets });
    const row = await screen.findByTestId('remain-row');
    await vi.waitFor(() => expect(row).toHaveTextContent('本月支出'));
    expect(row).toHaveTextContent('4,500');
  });

  it('shows the overspend when the budget is exceeded (B3)', async () => {
    renderHome({ budgets: [budget('b-total', 4000)] });
    const row = await screen.findByTestId('remain-row');
    await vi.waitFor(() => expect(row).toHaveTextContent('本月超支'));
    expect(row).toHaveTextContent('500 / 4,000');
  });
});

describe('Home amount entry', () => {
  it('shows the running result and the expression (B4)', async () => {
    const user = userEvent.setup();
    renderHome();
    expect(amount()).toHaveTextContent(/^0$/);
    await pressKeys(user, ['1', '2', '0', '+', '6', '5']);
    expect(amount()).toHaveTextContent(/^185$/);
    expect(screen.getByTestId('amount-expr')).toHaveTextContent('120+65');
  });

  it('enables saving only with an amount and a category (B5)', async () => {
    const user = userEvent.setup();
    renderHome();
    expect(saveButton()).toHaveAccessibleName('記入 個人帳本');
    expect(saveButton()).toBeDisabled();
    await user.click(await screen.findByRole('button', { name: '午餐' }));
    expect(saveButton()).toBeDisabled();
    await pressKeys(user, ['8']);
    expect(saveButton()).toBeEnabled();
  });

  it('types with the physical keyboard unless a text field has focus (B11)', async () => {
    const user = userEvent.setup();
    renderHome();
    await user.keyboard('42');
    expect(amount()).toHaveTextContent(/^42$/);
    const note = screen.getByLabelText('備註');
    await user.click(note);
    await user.keyboard('7');
    expect(note).toHaveValue('7');
    expect(amount()).toHaveTextContent(/^42$/);
  });
});

describe('Home categories', () => {
  it('lists active categories by group and switches with the kind (B10)', async () => {
    const user = userEvent.setup();
    renderHome();
    const lunch = await screen.findByRole('button', { name: '午餐' });
    expect(within(screen.getByRole('group', { name: '選擇分類' })).getByText('餐食')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '舊分類' })).toBeNull();
    await user.click(lunch);
    expect(lunch).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: '收入' }));
    expect(screen.queryByRole('button', { name: '午餐' })).toBeNull();
    const pay = screen.getByRole('button', { name: '薪資' });
    expect(pay).toHaveAttribute('aria-pressed', 'false');
  });

  it('points to category settings when there are none (B12)', async () => {
    renderHome({ categories: [] });
    expect(await screen.findByText('尚無分類')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '前往新增分類' })).toHaveAttribute('href', '/settings/categories');
  });

  it('clears the chosen category when the ledger changes (B16)', async () => {
    const user = userEvent.setup();
    renderHome();
    const lunch = await screen.findByRole('button', { name: '午餐' });
    await user.click(lunch);
    await user.click(screen.getByRole('button', { name: 'test-switch-ledger' }));
    expect(await screen.findByRole('button', { name: '記入 家庭' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '午餐' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Home saving', () => {
  async function fillAndSave(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: '午餐' }));
    await pressKeys(user, ['1', '2', '0', '+', '6', '5']);
    await user.type(screen.getByLabelText('備註'), '早餐店');
    await user.click(saveButton());
  }

  it('saves the evaluated amount, clears the form and confirms (B6)', async () => {
    vi.mocked(createTransaction).mockResolvedValue(savedRow({ note: '早餐店' }));
    const user = userEvent.setup();
    renderHome();
    await fillAndSave(user);

    expect(createTransaction).toHaveBeenCalledWith({
      ledger_id: 'l-personal',
      category_id: 'c-lunch',
      amount: 185,
      occurred_on: '2026-11-28',
      note: '早餐店',
      created_by: 'u-self',
      tag_id: null,
    });
    expect(await screen.findByText('已記入個人帳本：午餐 185')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '復原' })).toBeInTheDocument();
    expect(amount()).toHaveTextContent(/^0$/);
    expect(screen.getByRole('button', { name: '午餐' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('備註')).toHaveValue('');
  });

  it('deletes the saved transaction on 復原 (B7)', async () => {
    vi.mocked(createTransaction).mockResolvedValue(savedRow());
    vi.mocked(deleteTransaction).mockResolvedValue();
    const user = userEvent.setup();
    renderHome();
    await fillAndSave(user);
    await user.click(await screen.findByRole('button', { name: '復原' }));
    expect(deleteTransaction).toHaveBeenCalledWith('t-new');
    expect(await screen.findByText('已復原')).toBeInTheDocument();
  });

  it('hides the confirmation after 5 seconds (B8)', async () => {
    vi.mocked(createTransaction).mockResolvedValue(savedRow());
    // Re-install: the beforeEach install fakes Date only, and a second install does not widen it.
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderHome();
    await fillAndSave(user);
    await screen.findByText('已記入個人帳本：午餐 185');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('已記入個人帳本：午餐 185')).toBeNull();
  });

  it('keeps everything typed when the server cannot be reached (B9)', async () => {
    vi.mocked(createTransaction).mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    renderHome();
    await fillAndSave(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('伺服器暫時無法連線，輸入內容已保留');
    expect(amount()).toHaveTextContent(/^185$/);
    expect(screen.getByRole('button', { name: '午餐' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('備註')).toHaveValue('早餐店');
  });

  it('saves on the chosen date and keeps it for the next entry (B13)', async () => {
    vi.mocked(createTransaction).mockResolvedValue(savedRow({ occurred_on: '2026-11-27' }));
    const user = userEvent.setup();
    renderHome();
    const dateField = screen.getByTestId('date-field');
    expect(dateField).toHaveTextContent('今天');
    fireEvent.change(screen.getByLabelText('日期'), { target: { value: '2026-11-27' } });
    expect(dateField).toHaveTextContent('11/27（週五）');

    await user.click(await screen.findByRole('button', { name: '午餐' }));
    await pressKeys(user, ['5', '0']);
    await user.click(saveButton());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ occurred_on: '2026-11-27' }));
    await screen.findByText(/已記入/);
    expect(dateField).toHaveTextContent('11/27（週五）');
  });

  it('cannot save while offline (B14)', async () => {
    const user = userEvent.setup();
    renderHome({ isOffline: true });
    await user.click(await screen.findByRole('button', { name: '午餐' }));
    await pressKeys(user, ['5']);
    expect(saveButton()).toBeDisabled();
  });
});

describe('Home desktop overview', () => {
  it('shows the latest six transactions and the top three budgets (B15)', async () => {
    renderHome();
    const recent = await screen.findByRole('region', { name: '最近交易' });
    await vi.waitFor(() => expect(within(recent).getAllByRole('button')).toHaveLength(6));
    expect(within(recent).getByRole('link', { name: '看全部明細' })).toHaveAttribute('href', '/transactions');

    const budgets = screen.getByRole('region', { name: '11 月預算' });
    expect(within(budgets).getByText('還有 2 天')).toBeInTheDocument();
    // 4,500 of 20,000 used; day 28 of 30 is 93%, so the pace amount is 18,667.
    await vi.waitFor(() => expect(within(budgets).getByText('已用 23%')).toBeInTheDocument());
    expect(within(budgets).getByText('平均每天還能花 5,166（今天進度 93%）')).toBeInTheDocument();
    await vi.waitFor(() => {
      const rows = within(budgets).getAllByTestId('budget-row');
      expect(rows.map((r) => r.textContent?.slice(0, 2))).toEqual(['交通', '娛樂', '餐食']);
    });
    expect(within(budgets).getByRole('link', { name: '看本月全部' })).toHaveAttribute('href', '/month');
  });
});

describe('Home tag', () => {
  const tokyo = makeTag({ start_on: '2026-11-27', end_on: '2026-11-30' });
  const reno = makeTag({ id: 'tag-reno', name: '裝潢' });
  const tagSelect = () => screen.findByRole('combobox', { name: '標籤' });

  async function enter(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: '午餐' }));
    await pressKeys(user, ['8']);
  }

  it('shows no tag field while the ledger has no active tag', async () => {
    renderHome({ tags: [makeTag({ archived_at: '2026-01-01' })] });
    await screen.findByRole('button', { name: '午餐' });
    expect(screen.queryByRole('combobox', { name: '標籤' })).not.toBeInTheDocument();
  });

  it('applies the tag whose dates cover the entry, and saves it', async () => {
    const user = userEvent.setup();
    vi.mocked(createTransaction).mockResolvedValue(savedRow({ tag_id: tokyo.id }));
    renderHome({ tags: [tokyo, reno] });
    expect(await tagSelect()).toHaveDisplayValue('東京旅行');
    await enter(user);
    await user.click(saveButton());
    await vi.waitFor(() =>
      expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ tag_id: tokyo.id })),
    );
    expect(await screen.findByText(/^已記入個人帳本：午餐 185（東京旅行）$/)).toBeInTheDocument();
  });

  it('follows the date until a tag is picked by hand', async () => {
    const user = userEvent.setup();
    renderHome({ tags: [tokyo, reno] });
    const select = await tagSelect();
    fireEvent.change(screen.getByLabelText('日期'), { target: { value: '2026-11-10' } });
    expect(select).toHaveDisplayValue('無標籤');
    await user.selectOptions(select, '裝潢');
    fireEvent.change(screen.getByLabelText('日期'), { target: { value: '2026-11-28' } });
    expect(select).toHaveDisplayValue('裝潢');
  });

  it('can be cleared for one entry and comes back for the next', async () => {
    const user = userEvent.setup();
    vi.mocked(createTransaction).mockResolvedValue(savedRow());
    renderHome({ tags: [tokyo] });
    const select = await tagSelect();
    await user.selectOptions(select, '無標籤');
    await enter(user);
    await user.click(saveButton());
    await vi.waitFor(() =>
      expect(createTransaction).toHaveBeenLastCalledWith(expect.objectContaining({ tag_id: null })),
    );
    await vi.waitFor(() => expect(select).toHaveDisplayValue('東京旅行'));
  });

  it('does not apply a tag to income by itself', async () => {
    const user = userEvent.setup();
    renderHome({ tags: [tokyo] });
    const select = await tagSelect();
    await user.click(screen.getByRole('button', { name: '收入' }));
    expect(select).toHaveDisplayValue('無標籤');
  });
});
