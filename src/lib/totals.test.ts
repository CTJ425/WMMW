import { describe, expect, it } from 'vitest';
import { sumTotals } from './totals';
import { makeTx } from '../test/fixtures';
import type { PeriodSummaryItem } from './types';

describe('sumTotals', () => {
  it('sums expense and income and derives the net', () => {
    expect(
      sumTotals([
        { kind: 'expense', amount: 120 },
        { kind: 'expense', amount: 65 },
        { kind: 'income', amount: 50000 },
      ]),
    ).toEqual({ expense: 185, income: 50000, net: 49815 });
  });

  it('returns zeros for no entries', () => {
    expect(sumTotals([])).toEqual({ expense: 0, income: 0, net: 0 });
  });

  it('gives the same result from transactions and from period summary rows', () => {
    const txs = [
      makeTx({ id: 'a', category_id: 'c-lunch', amount: 120 }),
      makeTx({ id: 'b', category_id: 'c-lunch', amount: 80 }),
      makeTx({ id: 'c', category_id: 'c-mrt', amount: 30 }),
      makeTx({ id: 'd', category_id: 'c-pay', amount: 50000, kind: 'income' }),
    ];
    // Shape of get_period_summary: one row per category.
    const byCategory = new Map<string, PeriodSummaryItem>();
    for (const tx of txs) {
      const row = byCategory.get(tx.category_id);
      if (row) row.total_amount += tx.amount;
      else
        byCategory.set(tx.category_id, {
          group_id: tx.group_id,
          group_name: tx.group_name,
          group_color: tx.group_color,
          kind: tx.kind,
          category_id: tx.category_id,
          category_name: tx.category_name,
          total_amount: tx.amount,
          tx_count: 1,
        });
    }
    const fromRows = sumTotals(
      [...byCategory.values()].map((r) => ({ kind: r.kind, amount: Number(r.total_amount) })),
    );
    expect(fromRows).toEqual(sumTotals(txs));
    expect(fromRows).toEqual({ expense: 230, income: 50000, net: 49770 });
  });
});
