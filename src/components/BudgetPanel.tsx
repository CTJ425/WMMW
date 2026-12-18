import React, { useId, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatAmount, getGroupCssVar } from '../lib/format';
import type { BudgetRow, CategoryWithGroup, GroupColorCode, TransactionWithDetails } from '../lib/types';

// 「{M} 月預算」 (docs/UI-SPEC.md §7.1). Full on 本月; `compact` on the 記帳 desktop column (§5.6).

interface BudgetPanelProps {
  year: number;
  /** 0-indexed month the budgets and transactions belong to. */
  month: number;
  budgets: BudgetRow[];
  transactions: TransactionWithDetails[];
  categories: CategoryWithGroup[];
  compact?: boolean;
  loading?: boolean;
}

interface BudgetLine {
  id: string;
  name: string;
  color: string;
  used: number;
  limit: number;
}

const COMPACT_ROWS = 3;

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

export const BudgetPanel: React.FC<BudgetPanelProps> = ({
  year,
  month,
  budgets,
  transactions,
  categories,
  compact = false,
  loading = false,
}) => {
  const headingId = useId();
  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const spent = useMemo(
    () => transactions.filter((tx) => tx.kind === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
    [transactions],
  );
  const total = budgets.find((b) => !b.group_id && !b.category_id) ?? null;
  const lines = useMemo(() => {
    const sorted = budgetLines(budgets, transactions, categories).sort(
      (a, b) => b.used / b.limit - a.used / a.limit,
    );
    return compact ? sorted.slice(0, COMPACT_ROWS) : sorted;
  }, [budgets, transactions, categories, compact]);

  const renderTotal = (amount: number) => {
    const over = spent > amount;
    const usedPct = Math.min(100, (spent / amount) * 100);
    const usedLabel = `已用 ${Math.round((spent / amount) * 100)}%`;
    const pacePct = isCurrent ? (now.getDate() / daysInMonth) * 100 : null;
    const remainingDays = isCurrent ? Math.max(1, daysInMonth - now.getDate() + 1) : 0;
    const dailyAllowance = !over && remainingDays > 0 ? Math.floor((amount - spent) / remainingDays) : null;
    return (
      <div className={`big-remain${compact ? '' : ' is-figure'}`}>
        <div className={`v num${over ? ' over' : ''}`}>
          {over ? `超支 ${formatAmount(spent - amount)}` : formatAmount(amount - spent)}
          <small>
            {over ? '' : '剩餘 · '}已用 {formatAmount(spent)} / {formatAmount(amount)}
          </small>
        </div>
        <div
          className="track bullet"
          role="img"
          aria-label={
            pacePct === null
              ? `已用 ${Math.round(usedPct)}%`
              : `已用 ${Math.round(usedPct)}%，今天的進度線在 ${Math.round(pacePct)}%`
          }
        >
          <div className="bullet-zone-warn" aria-hidden="true" />
          <div className={`fill${over ? ' is-over' : ''}`} style={{ width: `${usedPct}%` }} />
          {pacePct !== null && <div className="pace" style={{ left: `${pacePct}%` }} />}
        </div>
        <div className="pace-label num">
          <span>{usedLabel}</span>
          {pacePct !== null && (
            <span>
              {dailyAllowance !== null
                ? `平均每天還能花 ${formatAmount(dailyAllowance)}（今天進度 ${Math.round(pacePct)}%）`
                : `今天進度 ${Math.round(pacePct)}%（照進度應用 ${formatAmount(Math.round((amount * pacePct) / 100))}）`}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="panel" aria-labelledby={headingId}>
      <div className="panel-head">
        <h2 className="sec" id={headingId}>
          {month + 1} 月預算
        </h2>
        <span className="aside">{isCurrent ? `還有 ${daysInMonth - now.getDate()} 天` : '已結束'}</span>
      </div>

      {loading ? (
        <div className="empty-box">載入中...</div>
      ) : budgets.length === 0 ? (
        <div className="empty-box">
          尚未設定預算
          <br />
          <Link to="/settings/budgets">設定預算</Link>
        </div>
      ) : (
        <>
          {total && renderTotal(total.amount)}
          {!compact && lines.length > 0 && (
            <div className="brow-cols" aria-hidden="true">
              <span>分類</span>
              <span>已用</span>
              <span>預算</span>
              <span>剩餘</span>
            </div>
          )}
          {lines.map((line) => {
            const over = line.used > line.limit;
            const left = line.limit - line.used;
            return (
              <div
                key={line.id}
                className={`brow${over ? ' is-over' : ''}${compact ? '' : ' brow-ledger'}`}
                data-testid="budget-row"
              >
                <div className="brow-top">
                  <span className="nm">
                    <span className="chip" style={{ background: line.color }} aria-hidden="true" />
                    {line.name}
                    {over && <span className="tag-over">超支 {formatAmount(line.used - line.limit)}</span>}
                  </span>
                  {compact ? (
                    <span className="v num">
                      {formatAmount(line.used)} / {formatAmount(line.limit)}
                    </span>
                  ) : (
                    <>
                      <span className="v num">
                        <span className="vh">已用 </span>
                        {formatAmount(line.used)}
                      </span>
                      <span className="v num">
                        <span className="vh">預算 </span>
                        {formatAmount(line.limit)}
                      </span>
                      <span className={`v num${over ? ' over' : ''}`}>
                        <span className="vh">剩餘 </span>
                        {over ? `−${formatAmount(-left)}` : formatAmount(left)}
                      </span>
                    </>
                  )}
                </div>
                <div className="track bullet bullet-sm">
                  <div className="bullet-zone-warn" aria-hidden="true" />
                  <div
                    className={`fill${over ? ' is-over' : ''}`}
                    style={{ width: `${Math.min(100, (line.used / line.limit) * 100)}%` }}
                  />
                  {isCurrent && !compact && (
                    <div className="pace" style={{ left: `${(now.getDate() / daysInMonth) * 100}%` }} />
                  )}
                </div>
              </div>
            );
          })}
          {compact && (
            <div className="brow brow-foot">
              <Link to="/month" className="btn btn-sm">
                看本月全部
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  );
};
