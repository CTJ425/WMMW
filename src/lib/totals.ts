import type { EntryKind } from './types';

export interface Totals {
  expense: number;
  income: number;
  net: number;
}

/**
 * Month totals shared by 明細 and 本月 (docs/UI-SPEC.md 12.1d, P3 completion check).
 * Callers pass transactions or get_period_summary rows; both take `kind` from the category group.
 */
export function sumTotals(entries: { kind: EntryKind; amount: number }[]): Totals {
  let expense = 0;
  let income = 0;
  for (const e of entries) {
    if (e.kind === 'income') income += e.amount;
    else expense += e.amount;
  }
  return { expense, income, net: income - expense };
}
