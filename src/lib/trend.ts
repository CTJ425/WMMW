import { formatAmount, toLocalDateStr } from './format';
import type { PeriodSeriesPoint } from './types';

// 支出趨勢 (docs/UI-SPEC.md §7.3): ranges, buckets and labels for get_period_series.

export type TrendMode = 'week' | 'month' | 'year';

export interface TrendRange {
  start: string;
  end: string;
  bucket: 'day' | 'month';
}

export interface TrendPoint {
  key: string;
  label: string;
  value: number;
}

const WEEKS = 8;
const MONTHS = 6;
/** Earlier than any real data; the RPC only returns months that have transactions. */
const YEAR_RANGE_START = '2000-01-01';

const parse = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const monday = (date: Date) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export function trendRange(mode: TrendMode, anchor: string): TrendRange {
  const a = parse(anchor);
  if (mode === 'week') {
    return { start: toLocalDateStr(addDays(monday(a), -7 * (WEEKS - 1))), end: anchor, bucket: 'day' };
  }
  if (mode === 'month') {
    return {
      start: toLocalDateStr(new Date(a.getFullYear(), a.getMonth() - (MONTHS - 1), 1)),
      end: anchor,
      bucket: 'month',
    };
  }
  return { start: YEAR_RANGE_START, end: anchor, bucket: 'month' };
}

/**
 * Buckets RPC rows into the points the chart draws, filling gaps with 0.
 * `today` decides whether the last year reads 「至今」.
 */
export function trendPoints(
  mode: TrendMode,
  rows: PeriodSeriesPoint[],
  anchor: string,
  today: string,
): TrendPoint[] {
  const a = parse(anchor);
  const sums = new Map<string, number>();
  const add = (key: string, value: number) => sums.set(key, (sums.get(key) ?? 0) + value);
  const points: TrendPoint[] = [];

  if (mode === 'week') {
    for (const r of rows) add(toLocalDateStr(monday(parse(r.bucket_date))), Number(r.expense_total));
    const last = monday(a);
    for (let i = WEEKS - 1; i >= 0; i--) {
      const d = addDays(last, -7 * i);
      const key = toLocalDateStr(d);
      points.push({ key, label: `${d.getMonth() + 1}/${d.getDate()}`, value: sums.get(key) ?? 0 });
    }
    return points;
  }

  if (mode === 'month') {
    for (const r of rows) add(r.bucket_date.slice(0, 7), Number(r.expense_total));
    for (let i = MONTHS - 1; i >= 0; i--) {
      const d = new Date(a.getFullYear(), a.getMonth() - i, 1);
      const key = toLocalDateStr(d).slice(0, 7);
      points.push({ key, label: `${d.getMonth() + 1}月`, value: sums.get(key) ?? 0 });
    }
    return points;
  }

  for (const r of rows) add(r.bucket_date.slice(0, 4), Number(r.expense_total));
  const lastYear = a.getFullYear();
  const years = [...sums.keys()].map(Number).filter((y) => y <= lastYear);
  const firstYear = Math.min(lastYear, ...years);
  for (let y = firstYear; y <= lastYear; y++) {
    const key = String(y);
    const label = y === lastYear && anchor === today ? `${y} 至今` : key;
    points.push({ key, label, value: sums.get(key) ?? 0 });
  }
  return points;
}

/** Y-axis numbers: 「39k」 from ten thousand up (§7.3). */
export const axisValue = (n: number) =>
  n >= 10000 ? `${Math.round(n / 1000)}k` : formatAmount(Math.round(n));
