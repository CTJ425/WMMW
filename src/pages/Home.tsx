import React, { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { useLedger } from '../components/ledgerContext';
import { Icon } from '../components/Icon';
import { Keypad } from '../components/Keypad';
import { RouteList } from '../components/RouteList';
import { TransactionDialog } from '../components/TransactionDialog';
import {
  createTransaction,
  deleteTransaction,
  fetchCategories,
  fetchEffectiveBudgets,
  fetchTransactionsRange,
} from '../lib/api';
import { evaluate, formatExpr, hasOperator, press, type AmountKey } from '../lib/amountExpr';
import {
  formatAmount,
  formatDisplayDate,
  getGroupCssVar,
  getMonthEndStr,
  getMonthStartStr,
  toLocalDateStr,
} from '../lib/format';
import type {
  BudgetRow,
  CategoryWithGroup,
  EntryKind,
  GroupColorCode,
  TransactionRow,
  TransactionWithDetails,
} from '../lib/types';

// 記帳 — docs/UI-SPEC.md §5, plan docs/designs/p2-entry.md.

const KEYBOARD_KEYS: Record<string, AmountKey> = {
  '+': '+',
  '-': '-',
  '=': '=',
  Backspace: 'back',
};

const TOAST_MS = 5000;
const UNDONE_TOAST_MS = 1800;

interface Toast {
  message: string;
  undoId: string | null;
  durationMs: number;
}

const isNetworkError = (err: unknown) =>
  err instanceof TypeError ||
  (err instanceof Error && /Failed to fetch|NetworkError|Load failed/i.test(err.message));

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName));

const byNewest = (a: TransactionWithDetails, b: TransactionWithDetails) =>
  b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at);

interface CategorySection {
  id: string;
  name: string;
  color: GroupColorCode;
  items: CategoryWithGroup[];
}

function groupCategories(categories: CategoryWithGroup[], kind: EntryKind): CategorySection[] {
  const sections: CategorySection[] = [];
  for (const c of categories) {
    if (c.group.kind !== kind || c.archived_at || c.group.archived_at) continue;
    let section = sections.find((s) => s.id === c.group.id);
    if (!section) {
      section = { id: c.group.id, name: c.group.name, color: c.group.color, items: [] };
      sections.push(section);
    }
    section.items.push(c);
  }
  return sections;
}

interface BudgetLine {
  id: string;
  name: string;
  color: string;
  used: number;
  limit: number;
}

function budgetLines(
  budgets: BudgetRow[],
  transactions: TransactionWithDetails[],
  categories: CategoryWithGroup[],
): BudgetLine[] {
  const groupInfo = new Map<string, { name: string; color: GroupColorCode }>();
  for (const tx of transactions) groupInfo.set(tx.group_id, { name: tx.group_name, color: tx.group_color });
  for (const c of categories) groupInfo.set(c.group.id, { name: c.group.name, color: c.group.color });
  const categoryInfo = new Map(categories.map((c) => [c.id, c]));

  const byGroup = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    byGroup.set(tx.group_id, (byGroup.get(tx.group_id) ?? 0) + tx.amount);
    byCategory.set(tx.category_id, (byCategory.get(tx.category_id) ?? 0) + tx.amount);
  }

  return budgets.flatMap((b): BudgetLine[] => {
    if (b.group_id) {
      const g = groupInfo.get(b.group_id);
      return [{
        id: b.id,
        name: g?.name ?? '群組',
        color: getGroupCssVar(g?.color ?? 'g8'),
        used: byGroup.get(b.group_id) ?? 0,
        limit: b.amount,
      }];
    }
    if (b.category_id) {
      const c = categoryInfo.get(b.category_id);
      return [{
        id: b.id,
        name: c?.name ?? '分類',
        color: getGroupCssVar(c?.group.color ?? 'g8'),
        used: byCategory.get(b.category_id) ?? 0,
        limit: b.amount,
      }];
    }
    return [];
  });
}

export const Home: React.FC = () => {
  const { user } = useAuth();
  const { ledgers, currentLedger, isLoadingLedgers, ledgerError, isOffline } = useLedger();
  const queryClient = useQueryClient();
  const budgetHeadingId = useId();
  const recentHeadingId = useId();

  const [kind, setKind] = useState<EntryKind>('expense');
  const [expr, setExpr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(() => toLocalDateStr(new Date()));
  const [note, setNote] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [newTxId, setNewTxId] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionWithDetails | null>(null);

  const now = new Date();
  const today = toLocalDateStr(now);
  const monthStart = getMonthStartStr(now.getFullYear(), now.getMonth());
  const monthEnd = getMonthEndStr(now.getFullYear(), now.getMonth());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const ledgerId = currentLedger?.id;
  const transactionsKey = ['transactions', ledgerId, monthStart, monthEnd];

  const { data: categories = [], isLoading: loadingCategories } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId!),
    enabled: Boolean(ledgerId),
  });

  const { data: monthTransactions, isLoading: loadingTransactions } = useQuery({
    queryKey: transactionsKey,
    queryFn: () => fetchTransactionsRange(ledgerId!, monthStart, monthEnd),
    enabled: Boolean(ledgerId),
  });

  const { data: monthBudgets } = useQuery({
    queryKey: ['budgets', ledgerId, monthStart],
    queryFn: () => fetchEffectiveBudgets(ledgerId!, monthStart),
    enabled: Boolean(ledgerId),
  });

  // A different ledger has different categories.
  useEffect(() => {
    setCategoryId('');
  }, [ledgerId]);

  // Physical keyboard (UI-SPEC §5.3, plan E6).
  useEffect(() => {
    if (editingTx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return;
      const key: AmountKey | undefined = /^[0-9]$/.test(e.key)
        ? (e.key as AmountKey)
        : KEYBOARD_KEYS[e.key];
      if (!key) return;
      e.preventDefault();
      setExpr((prev) => press(prev, key));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editingTx]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast]);

  const sections = useMemo(() => groupCategories(categories, kind), [categories, kind]);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const spent = useMemo(
    () =>
      (monthTransactions ?? [])
        .filter((tx) => tx.kind === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions],
  );
  const totalBudget = monthBudgets?.find((b) => !b.group_id && !b.category_id) ?? null;
  const topBudgetLines = useMemo(
    () =>
      budgetLines(monthBudgets ?? [], monthTransactions ?? [], categories)
        .sort((a, b) => b.used / b.limit - a.used / a.limit)
        .slice(0, 3),
    [monthBudgets, monthTransactions, categories],
  );

  const amount = evaluate(expr);
  const pending = hasOperator(expr);

  const invalidateMoney = () => {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['charts'] });
  };

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createTransaction>[0]) => createTransaction(input),
    onSuccess: (row: TransactionRow, input) => {
      const category = categories.find((c) => c.id === input.category_id);
      if (category && row.occurred_on >= monthStart && row.occurred_on <= monthEnd) {
        const detailed: TransactionWithDetails = {
          ...row,
          category_name: category.name,
          group_id: category.group.id,
          group_name: category.group.name,
          group_color: category.group.color,
          kind: category.group.kind,
          creator_name: null,
        };
        queryClient.setQueryData<TransactionWithDetails[]>(transactionsKey, (old) =>
          [detailed, ...(old ?? [])].sort(byNewest),
        );
      }
      invalidateMoney();
      setExpr('');
      setCategoryId('');
      setNote('');
      setSubmitError(null);
      setNewTxId(row.id);
      setToast({
        message: `已記入${currentLedger?.name ?? ''}：${category?.name ?? ''} ${formatAmount(row.amount)}`,
        undoId: row.id,
        durationMs: TOAST_MS,
      });
    },
    onError: (err) => {
      setSubmitError(
        isNetworkError(err)
          ? '伺服器暫時無法連線，輸入內容已保留'
          : err instanceof Error
            ? err.message
            : '儲存失敗，請再試一次',
      );
    },
  });

  const undoMutation = useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<TransactionWithDetails[]>(transactionsKey, (old) =>
        old?.filter((tx) => tx.id !== id),
      );
      invalidateMoney();
      setNewTxId(null);
      setToast({ message: '已復原', undoId: null, durationMs: UNDONE_TOAST_MS });
    },
    onError: () => {
      setToast({ message: '復原失敗，請到明細刪除', undoId: null, durationMs: TOAST_MS });
    },
  });

  const canSave =
    Boolean(currentLedger && user && selectedCategory) &&
    amount > 0 &&
    !isOffline &&
    !createMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !currentLedger || !user) return;
    createMutation.mutate({
      ledger_id: currentLedger.id,
      category_id: categoryId,
      amount,
      occurred_on: date,
      note: note || null,
      created_by: user.id,
    });
  };

  const switchKind = (next: EntryKind) => {
    setKind(next);
    setCategoryId('');
  };

  const ledgerName = currentLedger?.name ?? '載入中...';
  const recent = (monthTransactions ?? []).slice(0, 6);
  const monthNumber = now.getMonth() + 1;

  return (
    <div className="home-desk">
      <h1 className="visually-hidden">記帳</h1>

      <form className="entry" aria-label="記一筆" onSubmit={handleSubmit}>
        {ledgerError && (
          <p className="entry-error" role="alert">
            載入帳本失敗：{ledgerError}
          </p>
        )}

        <div className="remain-row" data-testid="remain-row">
          {monthBudgets && monthTransactions ? (
            totalBudget ? (
              spent > totalBudget.amount ? (
                <>
                  <span>本月超支</span>
                  <span className="num">
                    <b className="over">{formatAmount(spent - totalBudget.amount)}</b> /{' '}
                    {formatAmount(totalBudget.amount)}
                  </span>
                </>
              ) : (
                <>
                  <span>本月剩餘</span>
                  <span className="num">
                    <b>{formatAmount(totalBudget.amount - spent)}</b> / {formatAmount(totalBudget.amount)}
                  </span>
                </>
              )
            ) : (
              <>
                <span>本月支出</span>
                <span className="num">
                  <b>{formatAmount(spent)}</b>
                </span>
              </>
            )
          ) : (
            <span>&nbsp;</span>
          )}
        </div>

        <div className="amount-row">
          <div className="seg" role="group" aria-label="收支">
            <button
              type="button"
              data-kind="expense"
              aria-pressed={kind === 'expense'}
              onClick={() => switchKind('expense')}
            >
              支出
            </button>
            <button
              type="button"
              data-kind="income"
              aria-pressed={kind === 'income'}
              onClick={() => switchKind('income')}
            >
              收入
            </button>
          </div>
          <div className="amount">
            <span className="cur">NT$</span>
            <output className={`num${expr ? '' : ' empty'}`} aria-label="金額" aria-live="polite">
              {pending ? formatAmount(amount) : expr ? formatExpr(expr) : '0'}
            </output>
          </div>
        </div>
        {pending && (
          <div className="amount-expr num" data-testid="amount-expr">
            {formatExpr(expr)}
          </div>
        )}

        <div className="cat-scroll" role="group" aria-label="選擇分類">
          {isLoadingLedgers || loadingCategories ? (
            <p className="cat-empty">載入中...</p>
          ) : sections.length === 0 ? (
            <div className="cat-empty">
              <p>尚無分類</p>
              <Link to="/settings/categories">前往新增分類</Link>
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.id} className="cat-group">
                <p className="cat-group-name">
                  <span
                    className="chip"
                    style={{ background: getGroupCssVar(section.color) }}
                    aria-hidden="true"
                  />
                  {section.name}
                </p>
                <div className="cat-grid">
                  {section.items.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="cat"
                      style={{ '--c': getGroupCssVar(section.color) } as React.CSSProperties}
                      aria-pressed={c.id === categoryId}
                      onClick={() => setCategoryId(c.id)}
                    >
                      <span className="chip" aria-hidden="true" />
                      <span className="cat-name">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="meta-row">
          <label className="field date-field" data-testid="date-field">
            <Icon name="cal" />
            <span className="num">{formatDisplayDate(date)}</span>
            <input
              type="date"
              className="native-date-input"
              aria-label="日期"
              value={date}
              required
              onChange={(e) => setDate(e.target.value || today)}
            />
          </label>
          <label className="field">
            <Icon name="note" />
            <input
              type="text"
              aria-label="備註"
              placeholder="備註（選填）"
              maxLength={200}
              autoComplete="off"
              enterKeyHint="done"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>

        <Keypad onKey={(key) => setExpr((prev) => press(prev, key))} />

        <div className="save-wrap">
          {submitError && (
            <p className="form-error" role="alert">
              {submitError}
            </p>
          )}
          <button type="submit" className="btn primary save" disabled={!canSave}>
            記入 {ledgerName}
          </button>
        </div>
      </form>

      <div className="overview">
        <section className="panel" aria-labelledby={budgetHeadingId}>
          <div className="panel-head">
            <h2 className="sec" id={budgetHeadingId}>
              {monthNumber} 月預算
            </h2>
            <span className="aside">還有 {daysInMonth - now.getDate()} 天</span>
          </div>
          {totalBudget ? (
            <div className="big-remain">
              {(() => {
                const over = spent > totalBudget.amount;
                const usedPct = Math.min(100, (spent / totalBudget.amount) * 100);
                const pacePct = (now.getDate() / daysInMonth) * 100;
                return (
                  <>
                    <div className={`v num${over ? ' over' : ''}`}>
                      {over
                        ? `超支 ${formatAmount(spent - totalBudget.amount)}`
                        : formatAmount(totalBudget.amount - spent)}
                      <small>
                        {over ? '' : '剩餘 · '}已用 {formatAmount(spent)} / {formatAmount(totalBudget.amount)}
                      </small>
                    </div>
                    <div
                      className="track"
                      role="img"
                      aria-label={`已用 ${Math.round(usedPct)}%，今天的進度線在 ${Math.round(pacePct)}%`}
                    >
                      <div className={`fill${over ? ' is-over' : ''}`} style={{ width: `${usedPct}%` }} />
                      <div className="pace" style={{ left: `${pacePct}%` }} />
                    </div>
                    <div className="pace-label num">
                      <span>已用 {Math.round((spent / totalBudget.amount) * 100)}%</span>
                      <span>
                        今天進度 {Math.round(pacePct)}%（照進度應用{' '}
                        {formatAmount(Math.round((totalBudget.amount * pacePct) / 100))}）
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : (
            !monthBudgets?.length && (
              <div className="empty-box">
                尚未設定本月預算
                <br />
                <Link to="/settings/budgets">設定預算</Link>
              </div>
            )
          )}
          {topBudgetLines.map((line) => {
            const over = line.used > line.limit;
            return (
              <div key={line.id} className={`brow${over ? ' is-over' : ''}`} data-testid="budget-row">
                <div className="brow-top">
                  <span className="nm">
                    <span className="chip" style={{ background: line.color }} aria-hidden="true" />
                    {line.name}
                    {over && <span className="tag-over">超支 {formatAmount(line.used - line.limit)}</span>}
                  </span>
                  <span className="v num">
                    {formatAmount(line.used)} / {formatAmount(line.limit)}
                  </span>
                </div>
                <div className="track">
                  <div
                    className={`fill${over ? ' is-over' : ''}`}
                    style={{ width: `${Math.min(100, (line.used / line.limit) * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
          {monthBudgets && monthBudgets.length > 0 && (
            <div className="brow brow-foot">
              <Link to="/month" className="btn btn-sm">
                看本月全部
              </Link>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby={recentHeadingId}>
          <div className="panel-head">
            <h2 className="sec" id={recentHeadingId}>
              最近交易
            </h2>
            <Link to="/transactions" className="btn btn-sm">
              看全部明細
            </Link>
          </div>
          <div className="panel-body">
            <RouteList
              transactions={recent}
              today={today}
              newId={newTxId}
              onSelect={setEditingTx}
              emptyText={loadingTransactions ? '載入中...' : '本月還沒有記錄'}
            />
          </div>
        </section>
      </div>

      {toast && (
        <div className="toast" role="status">
          <span className="sw" aria-hidden="true" />
          <span className="toast-text">{toast.message}</span>
          {toast.undoId && (
            <button
              type="button"
              disabled={undoMutation.isPending}
              onClick={() => undoMutation.mutate(toast.undoId!)}
            >
              復原
            </button>
          )}
        </div>
      )}

      {editingTx && (
        <TransactionDialog
          transaction={editingTx}
          ledgers={ledgers}
          onClose={() => setEditingTx(null)}
        />
      )}
    </div>
  );
};

export default Home;
