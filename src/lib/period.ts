import { getMonthEndStr, getMonthStartStr, toLocalDateStr } from './format';

export type PeriodGranularity = 'day' | 'week' | 'month' | 'year';

export interface PeriodWindow {
  granularity: PeriodGranularity;
  /** Primary period start (YYYY-MM-DD), used for KPI & category donut. */
  start: string;
  /** Primary period end (YYYY-MM-DD), used for KPI & category donut. */
  end: string;
  /** Series query start (YYYY-MM-DD); for 'day' spans 7 days ending on anchor. */
  seriesStart: string;
  /** Series query end (YYYY-MM-DD). */
  seriesEnd: string;
  /** Bucket passed to fetchPeriodSeries. */
  bucket: 'day' | 'month';
  /** Human-readable Chinese label for the PeriodBar. */
  label: string;
  /** Whether shifting forward by +1 is allowed (cannot move into the future). */
  canNext: boolean;
  /** Year & 0-indexed month of the anchor date (used by BudgetPanel & MonthHeatmap). */
  year: number;
  month: number;
}

const WEEKDAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'];

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday-start week (ISO / Taiwan calendar convention). */
export function startOfWeekMonday(date: Date): Date {
  const day = date.getDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(date, diff);
}

export function shiftAnchorDate(
  anchor: Date,
  granularity: PeriodGranularity,
  delta: -1 | 1,
): Date {
  switch (granularity) {
    case 'day':
      return addDays(anchor, delta);
    case 'week':
      return addDays(anchor, delta * 7);
    case 'month':
      return new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1);
    case 'year':
      return new Date(anchor.getFullYear() + delta, 0, 1);
  }
}

export function getPeriodWindow(
  granularity: PeriodGranularity,
  anchor: Date,
  now: Date = new Date(),
): PeriodWindow {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStr = toLocalDateStr(today);

  if (granularity === 'day') {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    const start = toLocalDateStr(d);
    const seriesStart = toLocalDateStr(addDays(d, -6));
    const label = `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAY_SHORT[d.getDay()]}）`;
    return {
      granularity,
      start,
      end: start,
      seriesStart,
      seriesEnd: start,
      bucket: 'day',
      label,
      canNext: start < todayStr,
      year: d.getFullYear(),
      month: d.getMonth(),
    };
  }

  if (granularity === 'week') {
    const mon = startOfWeekMonday(anchor);
    const sun = addDays(mon, 6);
    const start = toLocalDateStr(mon);
    const end = toLocalDateStr(sun);
    const currentMon = toLocalDateStr(startOfWeekMonday(today));
    const label = `${mon.getMonth() + 1}/${mon.getDate()} – ${sun.getMonth() + 1}/${sun.getDate()}`;
    return {
      granularity,
      start,
      end,
      seriesStart: start,
      seriesEnd: end,
      bucket: 'day',
      label,
      canNext: start < currentMon,
      year: mon.getFullYear(),
      month: mon.getMonth(),
    };
  }

  if (granularity === 'month') {
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const start = getMonthStartStr(y, m);
    const end = getMonthEndStr(y, m);
    const canNext = y < today.getFullYear() || (y === today.getFullYear() && m < today.getMonth());
    return {
      granularity,
      start,
      end,
      seriesStart: start,
      seriesEnd: end,
      bucket: 'day',
      label: `${y} 年 ${m + 1} 月`,
      canNext,
      year: y,
      month: m,
    };
  }

  // year
  const y = anchor.getFullYear();
  const start = `${y}-01-01`;
  const end = `${y}-12-31`;
  return {
    granularity: 'year',
    start,
    end,
    seriesStart: start,
    seriesEnd: end,
    bucket: 'month',
    label: `${y} 年`,
    canNext: y < today.getFullYear(),
    year: y,
    month: 0,
  };
}
