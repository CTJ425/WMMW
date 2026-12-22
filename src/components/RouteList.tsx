import React from 'react';
import { DAY_NAMES, formatAmount, getGroupCssVar } from '../lib/format';
import type { TransactionWithDetails } from '../lib/types';

// Transactions as a statement ledger: each day opens with a sub-head and its subtotal (docs/UI-SPEC.md §6, item 4).

interface RouteListProps {
  /** Already sorted newest first (date, then creation time). */
  transactions: TransactionWithDetails[];
  /** Local date string (YYYY-MM-DD) of today. */
  today: string;
  newId?: string | null;
  onSelect: (tx: TransactionWithDetails) => void;
  emptyText: string;
  /** Shared ledgers show who recorded each transaction (docs/SPEC.md). */
  showCreator?: boolean;
}

interface Stop {
  date: string;
  items: TransactionWithDetails[];
}

function groupByDay(transactions: TransactionWithDetails[]): Stop[] {
  const stops: Stop[] = [];
  for (const tx of transactions) {
    const last = stops.at(-1);
    if (last?.date === tx.occurred_on) last.items.push(tx);
    else stops.push({ date: tx.occurred_on, items: [tx] });
  }
  return stops;
}

function stopLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { md: `${m}/${d}`, weekday: `週${DAY_NAMES[new Date(y, m - 1, d).getDay()]}` };
}

function daySummary(items: TransactionWithDetails[]): string {
  const net = items.reduce((sum, tx) => sum + (tx.kind === 'income' ? -tx.amount : tx.amount), 0);
  return net < 0 ? `結餘 +${formatAmount(-net)}` : `支出 ${formatAmount(net)}`;
}

function txMeta(tx: TransactionWithDetails, showCreator: boolean): string {
  const parts = [tx.note, showCreator ? tx.creator_name : null, tx.tag_name, tx.recurring_rule_id ? '週期' : null];
  return parts.filter(Boolean).join(' · ');
}

export const RouteList: React.FC<RouteListProps> = ({
  transactions,
  today,
  newId,
  onSelect,
  emptyText,
  showCreator = false,
}) => {
  if (transactions.length === 0) {
    return <div className="empty-box">{emptyText}</div>;
  }

  return (
    <div className="route">
      {groupByDay(transactions).map((stop) => {
        const isToday = stop.date === today;
        const label = stopLabel(stop.date);
        return (
          <section key={stop.date} className={`stop${isToday ? ' today' : ''}`}>
            <div className="stop-head">
              <h3 className="stop-date num">
                {label.md}
                <small>
                  {isToday ? '今天 · ' : ''}
                  {label.weekday}
                </small>
              </h3>
              <span className="stop-sum num">{daySummary(stop.items)}</span>
            </div>
            <div className="tx-list">
              {stop.items.map((tx) => {
                const income = tx.kind === 'income';
                const meta = txMeta(tx, showCreator);
                return (
                  <button
                    key={tx.id}
                    type="button"
                    className={`tx${tx.id === newId ? ' new' : ''}`}
                    onClick={() => onSelect(tx)}
                  >
                    <span
                      className="chip"
                      style={{ background: getGroupCssVar(tx.group_color) }}
                      aria-hidden="true"
                    />
                    <span>
                      <span className="nm">{tx.category_name}</span>
                      {meta && <span className="nt">{meta}</span>}
                    </span>
                    <span className={`amt num${income ? ' inc' : ''}`}>
                      {income ? '+' : ''}
                      {formatAmount(tx.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
