import { describe, expect, it } from 'vitest';
import { formatSigned } from './format';
import { monthSteps } from './waterfall';

const point = (month: string, income: number, expense: number) => ({
  bucket_date: `2026-${month}-01`,
  income_total: income,
  expense_total: expense,
});

describe('formatSigned', () => {
  it('signs net amounts with + and the true minus sign', () => {
    expect(formatSigned(1200)).toBe('+1,200');
    expect(formatSigned(-5)).toBe('−5');
    expect(formatSigned(0)).toBe('0');
  });
});

describe('monthSteps', () => {
  it('orders the months and takes each one\'s net', () => {
    expect(monthSteps([point('11', 50000, 1300), point('10', 50000, 39200)])).toEqual([
      { key: '2026-10-01', label: '10 月', value: 10800 },
      { key: '2026-11-01', label: '11 月', value: 48700 },
    ]);
  });

  it('shows a month without transactions as a zero step instead of skipping it', () => {
    expect(monthSteps([point('09', 100, 0), point('12', 0, 40)]).map((s) => [s.label, s.value])).toEqual([
      ['9 月', 100],
      ['10 月', 0],
      ['11 月', 0],
      ['12 月', -40],
    ]);
  });
});
