import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { RouteList } from '../components/RouteList';
import { TransactionSheet } from '../components/TransactionSheet';
import { fetchTransactionsRange } from '../lib/api';
import { isNetworkError } from '../lib/errors';
import { formatAmount, getMonthEndStr, getMonthStartStr, toLocalDateStr } from '../lib/format';
import { sumTotals } from '../lib/totals';
import type { TransactionWithDetails } from '../lib/types';

// 明細 (docs/UI-SPEC.md §6): month switcher, month totals, group filter and search, route list.

const EMPTY_TEXT = '這個條件下沒有交易。試著清除篩選或換個月份。';

function loadErrorText(err: unknown) {
  if (isNetworkError(err)) return '伺服器暫時無法連線';
  return `明細載入失敗：${err instanceof Error ? err.message : String(err)}`;
}

export const Transactions: React.FC = () => {
  const { ledgers, currentLedger } = useLedger();
  const now = new Date();
  const today = toLocalDateStr(now);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [groupFilter, setGroupFilter] = useState('');
  const [query, setQuery] = useState('');
  const [editingTx, setEditingTx] = useState<TransactionWithDetails | null>(null);

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const monthStart = getMonthStartStr(year, month);
  const monthEnd = getMonthEndStr(year, month);

  const {
    data: transactions = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['transactions', currentLedger?.id, monthStart, monthEnd],
    queryFn: () => fetchTransactionsRange(currentLedger!.id, monthStart, monthEnd),
    enabled: Boolean(currentLedger?.id),
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };

  // Totals cover the whole month so they match 本月; filters only narrow the list.
  const totals = useMemo(() => sumTotals(transactions), [transactions]);

  const groups = useMemo(() => {
    const names = new Map<string, string>();
    for (const tx of transactions) names.set(tx.group_id, tx.group_name);
    return [...names].sort((a, b) => a[1].localeCompare(b[1], 'zh-Hant'));
  }, [transactions]);

  // A group picked in another month may not exist here; treat it as 全部分類.
  const activeGroup = groups.some(([id]) => id === groupFilter) ? groupFilter : '';

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (activeGroup && tx.group_id !== activeGroup) return false;
      if (q && !`${tx.category_name}\n${tx.note ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transactions, activeGroup, query]);

  const money = (value: number) => (isLoading ? '—' : formatAmount(value));
  const net = isLoading ? '—' : `${totals.net >= 0 ? '+' : '−'}${formatAmount(Math.abs(totals.net))}`;

  return (
    <div className="page">
      {error && (
        <p className="page-error" role="alert">
          {loadErrorText(error)}
        </p>
      )}

      <div className="page-head">
        <h1 className="title">明細</h1>
        <div className="month-bar">
          <button type="button" className="icon-btn" aria-label="上個月" onClick={() => shiftMonth(-1)}>
            <Icon name="left" />
          </button>
          <span className="m num" aria-live="polite">
            {year} 年 {month + 1} 月
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="下個月"
            disabled={isCurrentMonth}
            onClick={() => shiftMonth(1)}
          >
            <Icon name="right" />
          </button>
        </div>
      </div>

      <div className="panel totals num" role="group" aria-label="月份合計">
        <div>
          <small>支出</small>
          <b>{money(totals.expense)}</b>
        </div>
        <div>
          <small>收入</small>
          <b className="inc">{money(totals.income)}</b>
        </div>
        <div>
          <small>結餘</small>
          <b>{net}</b>
        </div>
      </div>

      <search className="filters">
        <label className="field">
          <span className="vh">分類篩選</span>
          <select value={activeGroup} onChange={(e) => setGroupFilter(e.target.value)}>
            <option value="">全部分類</option>
            {groups.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <Icon name="search" size={18} />
          <span className="vh">搜尋備註或分類</span>
          <input
            type="search"
            placeholder="搜尋備註或分類"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </search>

      <RouteList
        transactions={visible}
        today={today}
        onSelect={setEditingTx}
        showCreator={currentLedger?.kind === 'shared'}
        emptyText={isLoading ? '載入中...' : EMPTY_TEXT}
      />

      {editingTx && (
        <TransactionSheet
          transaction={editingTx}
          ledgers={ledgers}
          onClose={() => setEditingTx(null)}
        />
      )}
    </div>
  );
};

export default Transactions;
