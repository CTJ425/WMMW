import React, { useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BudgetPanel } from '../components/BudgetPanel';
import { useLedger } from '../components/ledgerContext';
import { MonthBar } from '../components/MonthBar';
import { TrendChart } from '../components/TrendChart';
import { useMonthCursor } from '../components/useMonthCursor';
import {
  fetchCategories,
  fetchEffectiveBudgets,
  fetchPeriodSeries,
  fetchTransactionsRange,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import {
  formatAmount,
  getGroupCssVar,
  getMonthEndStr,
  getMonthStartStr,
  toLocalDateStr,
} from '../lib/format';
import { sumTotals } from '../lib/totals';
import { trendPoints, trendRange, type TrendMode } from '../lib/trend';
import type { GroupColorCode } from '../lib/types';

// 本月: cashflow KPI strip, budget progress, spending by group, spending trend.

const TREND_MODES: [TrendMode, string][] = [
  ['week', '週'],
  ['month', '月'],
  ['year', '年'],
];

interface GroupSpend {
  id: string;
  name: string;
  color: GroupColorCode;
  amount: number;
}

export const Month: React.FC = () => {
  const { currentLedger } = useLedger();
  const ledgerId = currentLedger?.id;
  const { year, month, shift } = useMonthCursor();
  const [trendMode, setTrendMode] = useState<TrendMode>('month');
  const distHeadingId = useId();
  const trendHeadingId = useId();

  const today = toLocalDateStr(new Date());
  const monthStart = getMonthStartStr(year, month);
  const monthEnd = getMonthEndStr(year, month);
  // The trend ends today in the current month, otherwise on the month's last day.
  const anchor = today < monthEnd ? today : monthEnd;
  const range = trendRange(trendMode, anchor);

  const transactionsQuery = useQuery({
    queryKey: ['transactions', ledgerId, monthStart, monthEnd],
    queryFn: () => fetchTransactionsRange(ledgerId!, monthStart, monthEnd),
    enabled: Boolean(ledgerId),
  });
  const budgetsQuery = useQuery({
    queryKey: ['budgets', ledgerId, monthStart],
    queryFn: () => fetchEffectiveBudgets(ledgerId!, monthStart),
    enabled: Boolean(ledgerId),
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId!),
    enabled: Boolean(ledgerId),
  });
  const seriesQuery = useQuery({
    queryKey: ['charts', 'series', ledgerId, range.start, range.end, range.bucket],
    queryFn: () => fetchPeriodSeries(ledgerId!, range.start, range.end, range.bucket),
    enabled: Boolean(ledgerId),
  });

  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const totals = useMemo(() => sumTotals(transactions), [transactions]);
  const totalSpent = totals.expense;
  const savingsRate =
    totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : null;

  const spendByGroup = useMemo<GroupSpend[]>(() => {
    const groups = new Map<string, GroupSpend>();
    for (const tx of transactions) {
      if (tx.kind !== 'expense' || tx.amount === 0) continue;
      const g = groups.get(tx.group_id);
      if (g) g.amount += tx.amount;
      else groups.set(tx.group_id, { id: tx.group_id, name: tx.group_name, color: tx.group_color, amount: tx.amount });
    }
    return [...groups.values()].sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const points = useMemo(
    () => (seriesQuery.data ? trendPoints(trendMode, seriesQuery.data, anchor, today) : []),
    [seriesQuery.data, trendMode, anchor, today],
  );

  const error = transactionsQuery.error ?? budgetsQuery.error ?? seriesQuery.error;
  const what = transactionsQuery.error ? '明細' : budgetsQuery.error ? '預算' : '趨勢';

  return (
    <div className="page">
      {error && (
        <p className="page-error" role="alert">
          {loadErrorText(error, what)}
        </p>
      )}

      <div className="page-head">
        <h1 className="title">本月</h1>
        <MonthBar year={year} month={month} onShift={shift} />
      </div>

      {!transactionsQuery.isLoading && (
        <section className="panel kpi-strip" aria-label="本月現金流">
          <div className="kpi-cell">
            <small>收入</small>
            <b className="num inc">{formatAmount(totals.income)}</b>
          </div>
          <div className="kpi-cell">
            <small>支出</small>
            <b className="num">{formatAmount(totals.expense)}</b>
          </div>
          <div className="kpi-cell">
            <small>
              淨結餘
              {savingsRate !== null && (
                <span className={`kpi-badge num ${savingsRate < 0 ? 'is-over' : ''}`}>
                  儲蓄率 {savingsRate}%
                </span>
              )}
            </small>
            <b className={`num ${totals.net < 0 ? 'over' : totals.net > 0 ? 'inc' : ''}`}>
              {totals.net > 0 ? '+' : ''}
              {formatAmount(totals.net)}
            </b>
          </div>
        </section>
      )}

      <BudgetPanel
        year={year}
        month={month}
        budgets={budgetsQuery.data ?? []}
        transactions={transactions}
        categories={categories}
        loading={budgetsQuery.isLoading || transactionsQuery.isLoading}
      />

      <section className="panel" aria-labelledby={distHeadingId}>
        <div className="panel-head">
          <h2 className="sec" id={distHeadingId}>
            支出分布
          </h2>
          {!transactionsQuery.isLoading && <span className="aside num">共 {formatAmount(totalSpent)}</span>}
        </div>
        {transactionsQuery.isLoading ? (
          <div className="empty-box">載入中...</div>
        ) : spendByGroup.length === 0 ? (
          <div className="empty-box">這個月還沒有支出</div>
        ) : (
          <>
            <div className="stack" role="img" aria-label="各群組支出比例">
              {spendByGroup.map((g) => (
                <span key={g.id} style={{ flex: g.amount, background: getGroupCssVar(g.color) }} />
              ))}
            </div>
            <div className="legend">
              {spendByGroup.map((g) => (
                <div key={g.id} className="legend-row" data-testid="legend-row">
                  <span className="chip" style={{ background: getGroupCssVar(g.color) }} aria-hidden="true" />
                  <span>{g.name}</span>
                  <span className="pct num">{((g.amount / totalSpent) * 100).toFixed(1)}%</span>
                  <b className="num">{formatAmount(g.amount)}</b>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="panel" aria-labelledby={trendHeadingId}>
        <div className="panel-head">
          <h2 className="sec" id={trendHeadingId}>
            支出趨勢
          </h2>
          <div className="seg" role="group" aria-label="期間">
            {TREND_MODES.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={trendMode === mode}
                onClick={() => setTrendMode(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {seriesQuery.isLoading ? (
          <div className="empty-box">載入中...</div>
        ) : (
          points.length > 0 && <TrendChart points={points} />
        )}
      </section>
    </div>
  );
};

export default Month;
