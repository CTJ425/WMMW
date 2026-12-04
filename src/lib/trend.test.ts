import { describe, expect, it } from 'vitest';
import { axisValue, trendPoints, trendRange } from './trend';
import type { PeriodSeriesPoint } from './types';

const row = (bucket_date: string, expense_total: number): PeriodSeriesPoint => ({
  bucket_date,
  expense_total,
  income_total: 0,
});

describe('trendRange', () => {
  it('covers 8 weeks starting on Monday for 週 (A1)', () => {
    expect(trendRange('week', '2026-11-28')).toEqual({ start: '2026-10-05', end: '2026-11-28', bucket: 'day' });
  });

  it('covers 6 months for 月 (A2)', () => {
    expect(trendRange('month', '2026-11-28')).toEqual({ start: '2026-06-01', end: '2026-11-28', bucket: 'month' });
  });

  it('starts far back for 年 (A3)', () => {
    expect(trendRange('year', '2026-11-28')).toEqual({ start: '2000-01-01', end: '2026-11-28', bucket: 'month' });
  });
});

describe('trendPoints', () => {
  it('sums days into Monday-start weeks (A1)', () => {
    const points = trendPoints('week', [row('2026-11-22', 100), row('2026-11-23', 40), row('2026-11-28', 60)], '2026-11-28', '2026-11-28');
    expect(points.map((p) => p.label)).toEqual(['10/5', '10/12', '10/19', '10/26', '11/2', '11/9', '11/16', '11/23']);
    expect(points.at(-2)!.value).toBe(100);
    expect(points.at(-1)!.value).toBe(100);
  });

  it('fills missing months with 0 (A2)', () => {
    const points = trendPoints('month', [row('2026-07-01', 500), row('2026-11-01', 900)], '2026-11-28', '2026-11-28');
    expect(points.map((p) => p.label)).toEqual(['6月', '7月', '8月', '9月', '10月', '11月']);
    expect(points.map((p) => p.value)).toEqual([0, 500, 0, 0, 0, 900]);
  });

  it('lists every year from the first one with data (A3)', () => {
    const rows = [row('2024-03-01', 10), row('2024-05-01', 20), row('2026-01-01', 5)];
    const now = trendPoints('year', rows, '2026-11-28', '2026-11-28');
    expect(now.map((p) => [p.label, p.value])).toEqual([['2024', 30], ['2025', 0], ['2026 至今', 5]]);
    const past = trendPoints('year', rows, '2026-10-31', '2026-11-28');
    expect(past.at(-1)!.label).toBe('2026');
    expect(trendPoints('year', [], '2026-11-28', '2026-11-28').map((p) => p.label)).toEqual(['2026 至今']);
  });
});

describe('axisValue', () => {
  it('abbreviates ten thousand and above (A4)', () => {
    expect(axisValue(39200)).toBe('39k');
    expect(axisValue(9800)).toBe('9,800');
  });
});
