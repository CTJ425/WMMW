import React, { useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BudgetPanel } from '../components/BudgetPanel';
import { DonutChart, type GroupBreakdown } from '../components/DonutChart';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { MonthHeatmap } from '../components/MonthHeatmap';
import { SpendingBarChart } from '../components/SpendingBarChart';
import { WaterfallChart } from '../components/WaterfallChart';
import {
  fetchCategories,
  fetchEffectiveBudgets,
  fetchPeriodSeries,
  fetchPeriodSummary,
  fetchTransactionsRange,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, toLocalDateStr } from '../lib/format';
import {
  getPeriodWindow,
  shiftAnchorDate,
  type PeriodGranularity,
} from '../lib/period';
import { sumTotals } from '../lib/totals';
import type { PeriodSummaryItem, TransactionWithDetails } from '../lib/types';

// 統計: single-source-of-truth 日 / 週 / 月 / 年 spending review with Donut, Bar & Heatmap.

const GRANULARITIES: [PeriodGranularity, string][] = [
  ['day', '日'],
  ['week', '週'],
  ['month', '月'],
  ['year', '年'],
];

function groupFromTransactions(transactions: TransactionWithDetails[]): GroupBreakdown[] {
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      color: TransactionWithDetails['group_color'];
      amount: number;
      cats: Map<string, { id: string; name: string; amount: number; txCount: number }>;
    }
  >();

  for (const tx of transactions) {
    if (tx.kind !== 'expense' || tx.amount === 0) continue;
    let g = groups.get(tx.group_id);
    if (!g) {
      g = { id: tx.group_id, name: tx.group_name, color: tx.group_color, amount: 0, cats: new Map() };
      groups.set(tx.group_id, g);
    }
    g.amount += tx.amount;
    const c = g.cats.get(tx.category_id);
    if (c) {
      c.amount += tx.amount;
      c.txCount += 1;
    } else {
      g.cats.set(tx.category_id, {
        id: tx.category_id,
        name: tx.category_name,
        amount: tx.amount,
        txCount: 1,
      });
    }
  }

  return [...groups.values()]
    .map((g) => ({
      id: g.id,
      name: g.name,
      color: g.color,
      amount: g.amount,
      categories: [...g.cats.values()].sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount);
}

function groupFromSummary(items: PeriodSummaryItem[]): GroupBreakdown[] {
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      color: PeriodSummaryItem['group_color'];
      amount: number;
      cats: { id: string; name: string; amount: number; txCount: number }[];
    }
  >();

  for (const item of items) {
    if (item.kind !== 'expense' || item.total_amount === 0) continue;
    let g = groups.get(item.group_id);
    if (!g) {
      g = { id: item.group_id, name: item.group_name, color: item.group_color, amount: 0, cats: [] };
      groups.set(item.group_id, g);
    }
    g.amount += item.total_amount;
    g.cats.push({
      id: item.category_id,
      name: item.category_name,
      amount: item.total_amount,
      txCount: item.tx_count,
    });
  }

  return [...groups.values()]
    .map((g) => ({
      id: g.id,
      name: g.name,
      color: g.color,
      amount: g.amount,
      categories: g.cats.sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount);
}

function totalsFromSummary(items: PeriodSummaryItem[]) {
  let expense = 0;
  let income = 0;
  for (const item of items) {
    if (item.kind === 'expense') expense += item.total_amount;
    else income += item.total_amount;
  }
  return { expense, income, net: income - expense };
}

const CHART_TITLES: Record<PeriodGranularity, string> = {
  day: '近 7 日消費對比',
  week: '本週每日消費',
  month: '每日消費熱力圖',
  year: '年度各月收支對比',
};

const PREV_LABELS: Record<PeriodGranularity, string> = {
  day: '前一天',
  week: '上一週',
  month: '上個月',
  year: '前一年',
};

const NEXT_LABELS: Record<PeriodGranularity, string> = {
  day: '後一天',
  week: '下一週',
  month: '下個月',
  year: '後一年',
};

export const Month: React.FC = () => {
  const { currentLedger } = useLedger();
  const ledgerId = currentLedger?.id;
  const [granularity, setGranularity] = useState<PeriodGranularity>('month');
  const [anchor, setAnchor] = useState<Date>(() => new Date());

  const distHeadingId = useId();
  const chartHeadingId = useId();
  const waterfallHeadingId = useId();

  const now = new Date();
  const today = toLocalDateStr(now);
  const period = getPeriodWindow(granularity, anchor, now);
  const isMonth = granularity === 'month';

  const shiftPeriod = (delta: -1 | 1) => {
    setAnchor((prev) => shiftAnchorDate(prev, granularity, delta));
  };

  const handleGranularityChange = (next: PeriodGranularity) => {
    setGranularity(next);
    setAnchor(new Date());
  };

  // Month mode uses transactions (also needed for BudgetPanel); other modes use lightweight RPC summary.
  const transactionsQuery = useQuery({
    queryKey: ['transactions', ledgerId, period.start, period.end],
    queryFn: () => fetchTransactionsRange(ledgerId!, period.start, period.end),
    enabled: Boolean(ledgerId) && isMonth,
  });

  const summaryQuery = useQuery({
    queryKey: ['charts', 'summary', ledgerId, period.start, period.end],
    queryFn: () => fetchPeriodSummary(ledgerId!, period.start, period.end),
    enabled: Boolean(ledgerId) && !isMonth,
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', ledgerId, period.start],
    queryFn: () => fetchEffectiveBudgets(ledgerId!, period.start),
    enabled: Boolean(ledgerId) && isMonth,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', ledgerId],
    queryFn: () => fetchCategories(ledgerId!),
    enabled: Boolean(ledgerId) && isMonth,
  });

  const seriesQuery = useQuery({
    queryKey: ['charts', 'series', ledgerId, period.seriesStart, period.seriesEnd, period.bucket],
    queryFn: () => fetchPeriodSeries(ledgerId!, period.seriesStart, period.seriesEnd, period.bucket),
    enabled: Boolean(ledgerId),
  });

  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const summaryItems = useMemo(() => summaryQuery.data ?? [], [summaryQuery.data]);

  const isLoadingStats = isMonth ? transactionsQuery.isLoading : summaryQuery.isLoading;

  const totals = useMemo(
    () => (isMonth ? sumTotals(transactions) : totalsFromSummary(summaryItems)),
    [isMonth, transactions, summaryItems],
  );

  const spendByGroup = useMemo(
    () => (isMonth ? groupFromTransactions(transactions) : groupFromSummary(summaryItems)),
    [isMonth, transactions, summaryItems],
  );

  const savingsRate =
    totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : null;

  const error =
    (isMonth ? transactionsQuery.error ?? budgetsQuery.error : summaryQuery.error) ??
    seriesQuery.error;
  const what =
    transactionsQuery.error || summaryQuery.error
      ? '統計'
      : budgetsQuery.error
        ? '預算'
        : '圖表';

  return (
    <div className="page">
      {error && (
        <p className="page-error" role="alert">
          {loadErrorText(error, what)}
        </p>
      )}

      <div className="page-head stats-head">
        <h1 className="title">統計</h1>

        <div className="stats-controls">
          <div className="seg" role="group" aria-label="統計期間">
            {GRANULARITIES.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={granularity === mode}
                onClick={() => handleGranularityChange(mode)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="month-bar">
            <button
              type="button"
              className="icon-btn"
              aria-label={PREV_LABELS[granularity]}
              onClick={() => shiftPeriod(-1)}
            >
              <Icon name="left" size={18} />
            </button>
            <span className="m num">{period.label}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label={NEXT_LABELS[granularity]}
              disabled={!period.canNext}
              onClick={() => shiftPeriod(1)}
            >
              <Icon name="right" size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Unified KPI strip: 支出 -> 收入 -> 結餘 (matches 明細 order) */}
      {!isLoadingStats && (
        <section className="panel kpi-strip" aria-label="期間收支總覽">
          <div className="kpi-cell">
            <small>支出</small>
            <b className="num">{formatAmount(totals.expense)}</b>
          </div>
          <div className="kpi-cell">
            <small>收入</small>
            <b className="num inc">{formatAmount(totals.income)}</b>
          </div>
          <div className="kpi-cell">
            <small>
              結餘
              {savingsRate !== null && (
                <span className={`kpi-badge num ${savingsRate < 0 ? 'is-over' : ''}`}>
                  儲蓄率 {savingsRate}%
                </span>
              )}
            </small>
            <b className={`num ${totals.net < 0 ? 'over' : totals.net > 0 ? 'inc' : ''}`}>
              {totals.net > 0 ? '+' : totals.net < 0 ? '−' : ''}
              {formatAmount(Math.abs(totals.net))}
            </b>
          </div>
        </section>
      )}

      {/* Monthly budget panel (only shown in Month view — no fake prorated budgets) */}
      {isMonth && (
        <BudgetPanel
          year={period.year}
          month={period.month}
          budgets={budgetsQuery.data ?? []}
          transactions={transactions}
          categories={categories}
          loading={budgetsQuery.isLoading || transactionsQuery.isLoading}
        />
      )}

      {/* Time-series visualization: Heatmap for Month, Bar Chart for Day / Week / Year */}
      <section className="panel" aria-labelledby={chartHeadingId}>
        <div className="panel-head">
          <h2 className="sec" id={chartHeadingId}>
            {CHART_TITLES[granularity]}
          </h2>
          <span className="aside num">{period.label}</span>
        </div>
        {seriesQuery.isLoading ? (
          <div className="empty-box">載入中...</div>
        ) : isMonth ? (
          <MonthHeatmap
            year={period.year}
            month={period.month}
            today={today}
            series={seriesQuery.data ?? []}
          />
        ) : (
          <SpendingBarChart
            granularity={granularity}
            series={seriesQuery.data ?? []}
            startDate={period.seriesStart}
            endDate={period.seriesEnd}
            selectedDate={granularity === 'day' ? period.start : undefined}
          />
        )}
      </section>

      {/* Category breakdown: Interactive Donut Ring + inline drill-down */}
      <section className="panel" aria-labelledby={distHeadingId}>
        <div className="panel-head">
          <h2 className="sec" id={distHeadingId}>
            支出分布
          </h2>
          {!isLoadingStats && (
            <span className="aside num">共 {formatAmount(totals.expense)}</span>
          )}
        </div>
        {isLoadingStats ? (
          <div className="empty-box">載入中...</div>
        ) : spendByGroup.length === 0 ? (
          <div className="empty-box">這個期間還沒有支出</div>
        ) : (
          <DonutChart groups={spendByGroup} total={totals.expense} />
        )}
      </section>

      {/* Cashflow Waterfall (Month & Year views when there is activity) */}
      {(isMonth || granularity === 'year') && !isLoadingStats && (totals.income > 0 || totals.expense > 0) && (
        <section className="panel" aria-labelledby={waterfallHeadingId}>
          <div className="panel-head">
            <h2 className="sec" id={waterfallHeadingId}>
              收支瀑布圖
            </h2>
            <span className="aside num">{period.label}</span>
          </div>
          <WaterfallChart income={totals.income} groups={spendByGroup} net={totals.net} />
        </section>
      )}
    </div>
  );
};

export default Month;
