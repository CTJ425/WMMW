import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { MonthBar } from '../components/MonthBar';
import { useLedger } from '../components/ledgerContext';
import { useMonthCursor } from '../components/useMonthCursor';
import {
  deleteBudget,
  fetchCategories,
  fetchCategoryGroups,
  fetchEffectiveBudgets,
  upsertBudget,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, getGroupCssVar, getMonthStartStr } from '../lib/format';
import type { BudgetRow } from '../lib/types';

export const Budgets: React.FC = () => {
  const { currentLedger } = useLedger();
  const queryClient = useQueryClient();
  const { year, month, shift } = useMonthCursor();

  const [scopeVal, setScopeVal] = useState('TOTAL');
  const [amountStr, setAmountStr] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ledgerId = currentLedger?.id ?? '';
  const monthStart = getMonthStartStr(year, month);

  const { data: groups = [], error: groupsError } = useQuery({
    queryKey: ['category_groups', ledgerId],
    queryFn: () => fetchCategoryGroups(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const { data: categories = [], error: catsError } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId),
    enabled: Boolean(ledgerId),
  });

  const {
    data: budgets = [],
    isLoading: loadingBudgets,
    error: budgetsError,
  } = useQuery({
    queryKey: ['budgets', ledgerId, monthStart],
    queryFn: () => fetchEffectiveBudgets(ledgerId, monthStart),
    enabled: Boolean(ledgerId),
  });

  const expenseGroups = useMemo(
    () => groups.filter((g) => g.kind === 'expense' && !g.archived_at),
    [groups],
  );
  const expenseCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.group.kind === 'expense' && !c.archived_at && !c.group.archived_at,
      ),
    [categories],
  );

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const budgetItems = useMemo(() => {
    return budgets
      .map((b) => {
        if (!b.group_id && !b.category_id) {
          return {
            row: b,
            name: '每月總預算',
            color: 'var(--line)',
            order: 0,
          };
        }
        if (b.group_id) {
          const g = groupMap.get(b.group_id);
          return {
            row: b,
            name: g ? `群組：${g.name}` : '已刪除群組',
            color: g ? getGroupCssVar(g.color) : 'var(--g8)',
            order: 1,
          };
        }
        const c = b.category_id ? catMap.get(b.category_id) : undefined;
        return {
          row: b,
          name: c ? `${c.group.name} · ${c.name}` : '已刪除分類',
          color: c ? getGroupCssVar(c.group.color) : 'var(--g8)',
          order: 2,
        };
      })
      .sort((a, b) => a.order - b.order);
  }, [budgets, groupMap, catMap]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['budgets'] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!ledgerId) return;
      const amount = Number(amountStr);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('請輸入大於 0 的整數預算金額');
      }
      let group_id: string | null = null;
      let category_id: string | null = null;
      if (scopeVal.startsWith('group:')) {
        group_id = scopeVal.slice('group:'.length);
      } else if (scopeVal.startsWith('cat:')) {
        category_id = scopeVal.slice('cat:'.length);
      }
      await upsertBudget({
        ledger_id: ledgerId,
        group_id,
        category_id,
        amount,
        effective_from: monthStart,
      });
    },
    onSuccess: () => {
      setAmountStr('');
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '儲存預算失敗'),
  });

  const deleteMutation = useMutation({
    mutationFn: (row: BudgetRow) => deleteBudget(row.id),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : '刪除失敗'),
  });

  const loadErr = budgetsError ?? groupsError ?? catsError;
  const alertText = errorMsg ?? (loadErr ? loadErrorText(loadErr, '預算') : null);

  return (
    <div className="page">
      <div className="page-head">
        <div className="sub-head">
          <Link to="/settings" className="icon-btn" aria-label="返回設定">
            <Icon name="left" />
          </Link>
          <h1 className="title">預算</h1>
        </div>
        <MonthBar year={year} month={month} onShift={shift} allowFuture />
      </div>

      <p className="sub-note">
        預算自「{year} 年 {month + 1} 月」起生效並自動沿用到之後月份，不跨月結轉。
      </p>

      {alertText && (
        <p className="page-error" role="alert">
          {alertText}
        </p>
      )}

      <section className="panel">
        {loadingBudgets ? (
          <div className="empty-box">載入中...</div>
        ) : budgetItems.length === 0 ? (
          <div className="empty-box">尚未設定任何預算</div>
        ) : (
          budgetItems.map((item) => (
            <div key={item.row.id} className="sub-row">
              <div className="sub-row-main">
                <span className="chip" style={{ background: item.color }} aria-hidden="true" />
                <div className="sub-row-text">
                  <span className="sub-row-title">{item.name}</span>
                  <span className="sub-row-meta num">
                    自 {item.row.effective_from.slice(0, 7)} 起生效
                  </span>
                </div>
              </div>
              <div className="sub-row-acts">
                <span className="sub-amt num">NT$ {formatAmount(item.row.amount)}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(item.row)}
                >
                  移除
                </button>
              </div>
            </div>
          ))
        )}

        <form
          className="add-row triple"
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
        >
          <label className="field">
            <span className="vh">預算對象</span>
            <select
              aria-label="預算對象"
              value={scopeVal}
              onChange={(e) => setScopeVal(e.target.value)}
            >
              <option value="TOTAL">每月總預算</option>
              {expenseGroups.length > 0 && (
                <optgroup label="群組預算">
                  {expenseGroups.map((g) => (
                    <option key={g.id} value={`group:${g.id}`}>
                      群組：{g.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {expenseCategories.length > 0 && (
                <optgroup label="分類預算">
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={`cat:${c.id}`}>
                      {c.group.name} · {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          <label className="field">
            <span>NT$</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="num"
              aria-label="金額（NT$）"
              placeholder="預算金額，例如 20000"
              value={amountStr}
              onChange={(e) =>
                setAmountStr(e.target.value.replace(/[^0-9]/g, '').slice(0, 9))
              }
            />
          </label>

          <button
            type="submit"
            className="btn primary"
            disabled={saveMutation.isPending || !amountStr || Number(amountStr) <= 0}
          >
            {saveMutation.isPending ? '儲存中...' : '儲存預算'}
          </button>
        </form>
      </section>
    </div>
  );
};

export default Budgets;
