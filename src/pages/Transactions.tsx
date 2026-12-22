import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { MonthBar } from '../components/MonthBar';
import { useMonthCursor } from '../components/useMonthCursor';
import { RouteList } from '../components/RouteList';
import { TransactionSheet } from '../components/TransactionSheet';
import { fetchTransactionsRange } from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, getMonthEndStr, getMonthStartStr, toLocalDateStr } from '../lib/format';
import { sumTotals } from '../lib/totals';
import type { TransactionWithDetails } from '../lib/types';

// 明細 (docs/UI-SPEC.md §6): month switcher, month totals, group filter and search, route list.

const EMPTY_TEXT = '這個條件下沒有交易。試著清除篩選或換個月份。';

export const Transactions: React.FC = () => {
  const { ledgers, currentLedger } = useLedger();
  const today = toLocalDateStr(new Date());
  const [searchParams, setSearchParams] = useSearchParams();
  const { year, month, shift } = useMonthCursor();
  const [groupFilter, setGroupFilter] = useState(() => searchParams.get('group') ?? '');
  const [tagFilter, setTagFilter] = useState('');
  const [query, setQuery] = useState('');
  const [editingTx, setEditingTx] = useState<TransactionWithDetails | null>(null);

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

  // Totals cover the whole month so they match 本月; filters only narrow the list.
  const totals = useMemo(() => sumTotals(transactions), [transactions]);

  const groups = useMemo(() => {
    const names = new Map<string, string>();
    for (const tx of transactions) names.set(tx.group_id, tx.group_name);
    return [...names].sort((a, b) => a[1].localeCompare(b[1], 'zh-Hant'));
  }, [transactions]);

  const tags = useMemo(() => {
    const names = new Map<string, string>();
    for (const tx of transactions) if (tx.tag_id && tx.tag_name) names.set(tx.tag_id, tx.tag_name);
    return [...names].sort((a, b) => a[1].localeCompare(b[1], 'zh-Hant'));
  }, [transactions]);
  const activeTag = tags.some(([id]) => id === tagFilter) ? tagFilter : '';

  // A group picked in another month may not exist here; treat it as 全部分類.
  const activeGroup = groups.some(([id]) => id === groupFilter) ? groupFilter : '';

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (activeGroup && tx.group_id !== activeGroup) return false;
      if (activeTag && tx.tag_id !== activeTag) return false;
      if (q && !`${tx.category_name}\n${tx.note ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transactions, activeGroup, activeTag, query]);

  const money = (value: number) => (isLoading ? '—' : formatAmount(value));
  const net = isLoading ? '—' : `${totals.net >= 0 ? '+' : '−'}${formatAmount(Math.abs(totals.net))}`;

  return (
    <div className="page">
      {error && (
        <p className="page-error" role="alert">
          {loadErrorText(error, '明細')}
        </p>
      )}

      <div className="page-head">
        <h1 className="title">明細</h1>
        <MonthBar year={year} month={month} onShift={shift} />
      </div>

      <div className="totals num" role="group" aria-label="月份合計">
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

      <search className={`filters${tags.length > 0 ? ' with-tags' : ''}`}>
        <label className="field">
          <span className="vh">分類篩選</span>
          <select
            value={activeGroup}
            onChange={(e) => {
              const next = e.target.value;
              setGroupFilter(next);
              if (next) setSearchParams({ group: next }, { replace: true });
              else setSearchParams({}, { replace: true });
            }}
          >
            <option value="">全部分類</option>
            {groups.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {tags.length > 0 && (
          <label className="field">
            <span className="vh">標籤篩選</span>
            <select value={activeTag} onChange={(e) => setTagFilter(e.target.value)}>
              <option value="">全部標籤</option>
              {tags.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field search-field">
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
