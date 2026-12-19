import type { WaterfallStep } from '../components/WaterfallChart';
import type { PeriodSeriesPoint } from './types';

/**
 * A year's months as waterfall steps, each month's net. The series only has months with
 * transactions; months between the first and the latest are filled in as zero steps so the
 * chart never skips one.
 */
export function monthSteps(series: PeriodSeriesPoint[]): WaterfallStep[] {
  if (series.length === 0) return [];
  const byMonth = new Map(series.map((p) => [p.bucket_date.slice(0, 7), p]));
  const keys = [...byMonth.keys()].sort();
  const year = Number(keys[0].slice(0, 4));
  const first = Number(keys[0].slice(5, 7));
  const last = Number(keys[keys.length - 1].slice(5, 7));
  const steps: WaterfallStep[] = [];
  for (let m = first; m <= last; m++) {
    const ym = `${year}-${String(m).padStart(2, '0')}`;
    const p = byMonth.get(ym);
    steps.push({
      key: `${ym}-01`,
      label: `${m} 月`,
      value: p ? p.income_total - p.expense_total : 0,
    });
  }
  return steps;
}
