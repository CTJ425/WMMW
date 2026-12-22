import type { FlowGroup } from '../components/SankeyChart';
import type { TransactionWithDetails } from './types';

/** Expenses by category group, largest first, each with its categories. */
export function groupFromTransactions(transactions: TransactionWithDetails[]): FlowGroup[] {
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
      amount: g.amount,
      categories: [...g.cats.values()].sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount);
}
