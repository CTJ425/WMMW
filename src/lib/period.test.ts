import { describe, expect, it } from 'vitest';
import { getPeriodWindow, shiftAnchorDate } from './period';

describe('period helpers', () => {
  const now = new Date(2026, 10, 28, 12, 0, 0); // 2026-11-28 (Sat)

  it('computes day window with 7-day trailing series', () => {
    const w = getPeriodWindow('day', now, now);
    expect(w.start).toBe('2026-11-28');
    expect(w.end).toBe('2026-11-28');
    expect(w.seriesStart).toBe('2026-11-22');
    expect(w.seriesEnd).toBe('2026-11-28');
    expect(w.canNext).toBe(false);
    expect(w.label).toBe('11/28（六）');

    const prev = shiftAnchorDate(now, 'day', -1);
    expect(getPeriodWindow('day', prev, now).canNext).toBe(true);
  });

  it('computes Monday-to-Sunday week window', () => {
    const w = getPeriodWindow('week', now, now);
    expect(w.start).toBe('2026-11-23');
    expect(w.end).toBe('2026-11-29');
    expect(w.label).toBe('11/23 – 11/29');
    expect(w.canNext).toBe(false);
  });

  it('computes year window with month bucket', () => {
    const w = getPeriodWindow('year', now, now);
    expect(w.start).toBe('2026-01-01');
    expect(w.end).toBe('2026-12-31');
    expect(w.bucket).toBe('month');
    expect(w.label).toBe('2026 年');
    expect(w.canNext).toBe(false);
  });
});
