import React, { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BudgetPanel } from '../components/BudgetPanel';
import { Icon } from '../components/Icon';
import { useLedger } from '../components/ledgerContext';
import { MonthHeatmap } from '../components/MonthHeatmap';
import { SankeyChart, type FlowCategory, type FlowGroup } from '../components/SankeyChart';
import { SpendingBarChart } from '../components/SpendingBarChart';
import { WaterfallChart } from '../components/WaterfallChart';
import {
  fetchCategories,
  fetchEffectiveBudgets,
  fetchPeriodSeries,
  fetchPeriodSummary,
  fetchTagSummary,
  fetchTransactionsRange,
} from '../lib/api';
import { loadErrorText } from '../lib/errors';
import { formatAmount, formatShare, formatSigned, toLocalDateStr } from '../lib/format';
import { groupFromTransactions } from '../lib/groupSpend';
import { monthSteps } from '../lib/waterfall';
import {
  getPeriodWindow,
  shiftAnchorDate,
  type PeriodGranularity,
} from '../lib/period';
import { sumTotals } from '../lib/totals';
import type { BudgetRow, PeriodSummaryItem, TransactionWithDetails } from '../lib/types';

// 統計: one statement page per 日 / 週 / 月 / 年 period — totals closed by a double rule, the budget ledger,
// where the money went (Sankey), when it was spent (heatmap / bars) and, for a year, how the balance built up.

const GRANULARITIES: [PeriodGranularity, string][] = [
  ['day', '日'],
  ['week', '週'],
  ['month', '月'],
  ['year', '年'],
];

function groupFromSummary(items: PeriodSummaryItem[]): FlowGroup[] {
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
      amount: g.amount,
      categories: g.cats.sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Income by category: the Sankey's sources. */
function incomeFromTransactions(transactions: TransactionWithDetails[]): FlowCategory[] {
  const cats = new Map<string, FlowCategory>();
  for (const tx of transactions) {
    if (tx.kind !== 'income' || tx.amount === 0) continue;
    const c = cats.get(tx.category_id) ?? { id: tx.category_id, name: tx.category_name, amount: 0 };
    c.amount += tx.amount;
    cats.set(tx.category_id, c);
  }
  return [...cats.values()];
}

function incomeFromSummary(items: PeriodSummaryItem[]): FlowCategory[] {
  return items
    .filter((i) => i.kind === 'income' && i.total_amount !== 0)
    .map((i) => ({ id: i.category_id, name: i.category_name, amount: i.total_amount }));
}

/** Expense groups whose own budget is exceeded in this period. */
function overBudgetGroups(budgets: BudgetRow[], groups: FlowGroup[]): Set<string> {
  const spent = new Map(groups.map((g) => [g.id, g.amount]));
  return new Set(
    budgets.filter((b) => b.group_id && (spent.get(b.group_id) ?? 0) > b.amount).map((b) => b.group_id!),
  );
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

  const tagHeadingId = useId();
  const flowHeadingId = useId();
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

  const tagQuery = useQuery({
    queryKey: ['charts', 'tags', ledgerId, period.start, period.end],
    queryFn: () => fetchTagSummary(ledgerId!, period.start, period.end),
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

  const incomes = useMemo(
    () => (isMonth ? incomeFromTransactions(transactions) : incomeFromSummary(summaryItems)),
    [isMonth, transactions, summaryItems],
  );

  const overGroupIds = useMemo(
    () => (isMonth ? overBudgetGroups(budgetsQuery.data ?? [], spendByGroup) : undefined),
    [isMonth, budgetsQuery.data, spendByGroup],
  );

  const yearSteps = useMemo(
    () => (granularity === 'year' ? monthSteps(seriesQuery.data ?? []) : []),
    [granularity, seriesQuery.data],
  );

  const tagSpend = (tagQuery.data ?? []).filter((t) => t.expense_total > 0);
  const untagged = totals.expense - tagSpend.reduce((sum, t) => sum + t.expense_total, 0);

  const savingsRate =
    totals.income > 0 ? ((totals.income - totals.expense) / totals.income) * 100 : null;

  const error =
    (isMonth ? transactionsQuery.error ?? budgetsQuery.error : summaryQuery.error) ??
    seriesQuery.error ??
    tagQuery.error;
  const what =
    transactionsQuery.error || summaryQuery.error
      ? '統計'
      : budgetsQuery.error
        ? '預算'
        : seriesQuery.error
          ? '圖表'
          : '標籤';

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

      {/* Statement totals: 結餘 leads, 收入 and 支出 beside it, closed by a double rule. */}
      {!isLoadingStats && (
        <section className="stmt-totals" aria-label="期間收支總覽">
          <div className="stmt-totals-lead">
            <span className="stmt-totals-label">結餘</span>
            <b className={`stmt-totals-hero num${totals.net < 0 ? ' over' : ''}`}>{formatSigned(totals.net)}</b>
            <span className="stmt-totals-note num">
              {savingsRate !== null ? `儲蓄率 ${savingsRate.toFixed(1)}%・收入減支出` : '收入減支出'}
            </span>
          </div>
          <div>
            <span className="stmt-totals-label">收入</span>
            <b className="stmt-totals-fig num">{formatAmount(totals.income)}</b>
            <span className="stmt-totals-note num">{incomes.length} 個來源</span>
          </div>
          <div>
            <span className="stmt-totals-label">支出</span>
            <b className="stmt-totals-fig num">{formatAmount(totals.expense)}</b>
            <span className="stmt-totals-note num">{spendByGroup.length} 個群組</span>
          </div>
        </section>
      )}

      {/* Monthly budget ledger (Month view only — no fake prorated budgets) */}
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

      {/* How much of the spending above belongs to a tag; the parts add up to 支出 */}
      {!isLoadingStats && tagSpend.length > 0 && (
        <section className="panel" aria-labelledby={tagHeadingId}>
          <div className="panel-head">
            <h2 className="sec" id={tagHeadingId}>
              標籤花費
            </h2>
            <span className="aside">已包含在上方支出</span>
          </div>
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col">標籤</th>
                <th scope="col">金額</th>
                <th scope="col">佔支出</th>
              </tr>
            </thead>
            <tbody>
              {tagSpend.map((t) => (
                <tr key={t.tag_id}>
                  <td>
                    <Link to={`/month/tags/${t.tag_id}`} className="tag-link">
                      {t.tag_name}
                    </Link>
                  </td>
                  <td className="num">{formatAmount(t.expense_total)}</td>
                  <td className="num">{formatShare(t.expense_total, totals.expense)}</td>
                </tr>
              ))}
              <tr>
                <td>未標籤</td>
                <td className="num">{formatAmount(untagged)}</td>
                <td className="num">{formatShare(untagged, totals.expense)}</td>
              </tr>
              <tr className="is-total">
                <td>支出合計</td>
                <td className="num">{formatAmount(totals.expense)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </section>
      )}

      {/* Where the money came from and went: Sankey, exact numbers one disclosure below */}
      <section className="panel" aria-labelledby={flowHeadingId}>
        <div className="panel-head">
          <h2 className="sec" id={flowHeadingId}>
            錢從哪來、流去哪
          </h2>
          <span className="aside">寬度＝金額；藍色是留下來的錢</span>
        </div>
        {isLoadingStats ? (
          <div className="empty-box">載入中...</div>
        ) : totals.income === 0 && totals.expense === 0 ? (
          <div className="empty-box">這個期間還沒有收支</div>
        ) : (
          <SankeyChart
            key={`${granularity}:${period.start}`}
            incomes={incomes}
            groups={spendByGroup}
            overGroupIds={overGroupIds}
          />
        )}
      </section>

      {/* When it was spent: Heatmap for Month, Bar Chart for Day / Week / Year */}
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

      {/* How the year's balance built up: one row per month (Year view) */}
      {granularity === 'year' && yearSteps.length > 0 && (
        <section className="panel" aria-labelledby={waterfallHeadingId}>
          <div className="panel-head">
            <h2 className="sec" id={waterfallHeadingId}>
              結餘怎麼累積
            </h2>
            <span className="aside">赤字月份往回扣</span>
          </div>
          <div className="panel-body">
            <WaterfallChart steps={yearSteps} totalLabel="全年" />
          </div>
        </section>
      )}
    </div>
  );
};

export default Month;
