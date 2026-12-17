import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { LedgerOutletContext } from '../components/ledgerContext';
import { makeLedger, renderWithProviders } from '../test/fixtures';
import {
  createCategory,
  createCategoryGroup,
  fetchCategories,
  fetchCategoryGroups,
  updateCategory,
  updateCategoryGroup,
} from '../lib/api';
import type { CategoryGroup, CategoryWithGroup } from '../lib/types';
import { Categories } from './Categories';

vi.mock('../lib/api', () => ({
  createCategory: vi.fn(),
  createCategoryGroup: vi.fn(),
  fetchCategories: vi.fn(),
  fetchCategoryGroups: vi.fn(),
  updateCategory: vi.fn(),
  updateCategoryGroup: vi.fn(),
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

const moveGroup: CategoryGroup = {
  id: 'g-move',
  ledger_id: 'l-personal',
  name: '交通',
  kind: 'expense',
  color: 'g2',
  sort_order: 20,
  archived_at: null,
};

const payGroup: CategoryGroup = {
  id: 'g-pay',
  ledger_id: 'l-personal',
  name: '薪資',
  kind: 'income',
  color: 'income',
  sort_order: 30,
  archived_at: null,
};

const cats: CategoryWithGroup[] = [
  {
    id: 'c-lunch',
    ledger_id: 'l-personal',
    group_id: 'g-food',
    name: '午餐',
    sort_order: 10,
    archived_at: null,
    group: foodGroup,
  },
  {
    id: 'c-snack',
    ledger_id: 'l-personal',
    group_id: 'g-food',
    name: '宵夜',
    sort_order: 20,
    archived_at: '2026-10-01T00:00:00Z',
    group: foodGroup,
  },
  {
    id: 'c-salary',
    ledger_id: 'l-personal',
    group_id: 'g-pay',
    name: '月薪',
    sort_order: 10,
    archived_at: null,
    group: payGroup,
  },
];

function renderCategories() {
  vi.mocked(fetchCategoryGroups).mockResolvedValue([foodGroup, moveGroup, payGroup]);
  vi.mocked(fetchCategories).mockResolvedValue(cats);
  vi.mocked(createCategoryGroup).mockResolvedValue(foodGroup);
  vi.mocked(createCategory).mockResolvedValue(cats[0]);
  vi.mocked(updateCategoryGroup).mockResolvedValue(undefined);
  vi.mocked(updateCategory).mockResolvedValue(undefined);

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
        <Route path="/settings/categories" element={<Categories />} />
      </Route>
    </Routes>,
    { route: '/settings/categories' },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Categories', () => {
  it('shows expense groups with archived chips struck through and switches to income', async () => {
    const user = userEvent.setup();
    renderCategories();

    expect(screen.getByRole('link', { name: '返回設定' })).toHaveAttribute('href', '/settings');
    expect(await screen.findByText('餐食')).toBeInTheDocument();
    expect(screen.getByText('1 個分類')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '午餐' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '宵夜' })).toHaveClass('arch');
    expect(screen.getByLabelText('選擇群組色盤')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '收入' }));
    expect(screen.getByText('薪資')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '月薪' })).toBeInTheDocument();
    expect(screen.queryByLabelText('選擇群組色盤')).not.toBeInTheDocument();
  });

  it('adds a new expense group with chosen swatch color', async () => {
    const user = userEvent.setup();
    renderCategories();
    await screen.findByText('餐食');

    await user.click(screen.getByRole('button', { name: '顏色：紅' }));
    await user.type(screen.getByPlaceholderText('新群組名稱，例如：寵物'), '寵物');
    await user.click(screen.getByRole('button', { name: '新增群組' }));

    await waitFor(() => {
      expect(createCategoryGroup).toHaveBeenCalledWith(
        expect.objectContaining({
          ledger_id: 'l-personal',
          name: '寵物',
          kind: 'expense',
          color: 'g5',
        }),
      );
    });
  });

  it('edits a group: rename, recolor, archive, and reorder', async () => {
    const user = userEvent.setup();
    renderCategories();
    await screen.findByText('餐食');

    const editBtns = screen.getAllByRole('button', { name: '編輯' });
    await user.click(editBtns[0]);

    const nameInput = screen.getByLabelText('修改群組名稱');
    await user.clear(nameInput);
    await user.type(nameInput, '飲食');
    await user.click(screen.getByRole('button', { name: '儲存' }));

    await waitFor(() => {
      expect(updateCategoryGroup).toHaveBeenCalledWith('g-food', { name: '飲食' });
    });

    await user.click(screen.getByRole('button', { name: '餐食 改為 綠' }));
    await waitFor(() => {
      expect(updateCategoryGroup).toHaveBeenCalledWith('g-food', { color: 'g3' });
    });

    await user.click(screen.getByRole('button', { name: '下移 餐食' }));
    await waitFor(() => {
      expect(updateCategoryGroup).toHaveBeenCalledWith('g-food', { sort_order: 20 });
      expect(updateCategoryGroup).toHaveBeenCalledWith('g-move', { sort_order: 10 });
    });

    await user.click(screen.getByRole('button', { name: '封存' }));
    await waitFor(() => {
      expect(updateCategoryGroup).toHaveBeenCalledWith(
        'g-food',
        expect.objectContaining({ archived_at: expect.any(String) }),
      );
    });
  });

  it('edits a category chip and adds a new category inline', async () => {
    const user = userEvent.setup();
    renderCategories();
    await screen.findByText('餐食');

    await user.click(screen.getByRole('button', { name: '午餐' }));
    const input = screen.getByLabelText('修改分類名稱');
    await user.clear(input);
    await user.type(input, '中餐');
    await user.click(screen.getByRole('button', { name: '儲存' }));

    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledWith('c-lunch', { name: '中餐' });
    });

    await user.click(screen.getByRole('button', { name: '宵夜' }));
    await user.click(screen.getByRole('button', { name: '還原' }));
    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledWith('c-snack', { archived_at: null });
    });

    const addCatBtns = screen.getAllByRole('button', { name: '＋ 新增分類' });
    await user.click(addCatBtns[0]);
    await user.type(screen.getByLabelText('在 餐食 新增分類'), '飲料');
    await user.click(screen.getByRole('button', { name: '新增' }));

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledWith(
        expect.objectContaining({
          ledger_id: 'l-personal',
          group_id: 'g-food',
          name: '飲料',
        }),
      );
    });
  });
});
