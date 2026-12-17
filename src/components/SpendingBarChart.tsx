import React, { useMemo, useState } from 'react';
import { formatAmount } from '../lib/format';
import type { PeriodGranularity } from '../lib/period';
import type { PeriodSeriesPoint } from '../lib/types';

export interface BarDatum {
  key: string;
  label: string;
  fullLabel: string;
  expense: number;
  income: number;
  highlight?: boolean;
}

interface SpendingBarChartProps {
  granularity: Exclude<PeriodGranularity, 'month'>;
  series: PeriodSeriesPoint[];
  startDate: string;
  endDate: string;
  selectedDate?: string;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function parseLocal(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function axisLabel(n: number): string {
  if (n >= 10_000) return `${Math.round(n / 1_000)}k`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

function buildBars(
  granularity: Exclude<PeriodGranularity, 'month'>,
  series: PeriodSeriesPoint[],
  startDate: string,
  endDate: string,
  selectedDate?: string,
): BarDatum[] {
  const map = new Map<string, PeriodSeriesPoint>();
  for (const pt of series) {
    map.set(pt.bucket_date.slice(0, 10), pt);
  }

  if (granularity === 'year') {
    const year = Number(startDate.slice(0, 4));
    const out: BarDatum[] = [];
    for (let m = 0; m < 12; m++) {
      const key = `${year}-${String(m + 1).padStart(2, '0')}-01`;
      const pt = map.get(key);
      out.push({
        key,
        label: `${m + 1}月`,
        fullLabel: `${year} 年 ${m + 1} 月`,
        expense: pt?.expense_total ?? 0,
        income: pt?.income_total ?? 0,
      });
    }
    return out;
  }

  // day (7 days) or week (7 days Mon-Sun)
  const start = parseLocal(startDate);
  const end = parseLocal(endDate);
  const out: BarDatum[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = fmtDate(d);
    const pt = map.get(key);
    out.push({
      key,
      label: granularity === 'week' ? `週${WEEKDAYS[d.getDay()]}` : `${d.getMonth() + 1}/${d.getDate()}`,
      fullLabel: `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`,
      expense: pt?.expense_total ?? 0,
      income: pt?.income_total ?? 0,
      highlight: selectedDate === key,
    });
  }
  return out;
}

const W = 520;
const H = 200;
const PAD = { top: 20, right: 12, bottom: 28, left: 42 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export const SpendingBarChart: React.FC<SpendingBarChartProps> = ({
  granularity,
  series,
  startDate,
  endDate,
  selectedDate,
}) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const bars = useMemo(
    () => buildBars(granularity, series, startDate, endDate, selectedDate),
    [granularity, series, startDate, endDate, selectedDate],
  );

  const isPaired = granularity === 'year';

  const maxVal = useMemo(() => {
    let m = 0;
    for (const b of bars) {
      m = Math.max(m, b.expense, isPaired ? b.income : 0);
    }
    return m > 0 ? m * 1.15 : 1000;
  }, [bars, isPaired]);

  const avgExpense = useMemo(() => {
    const total = bars.reduce((s, b) => s + b.expense, 0);
    return bars.length > 0 ? total / bars.length : 0;
  }, [bars]);

  const activeBar = useMemo(
    () => bars.find((b) => b.key === activeKey) ?? bars.find((b) => b.highlight) ?? null,
    [bars, activeKey],
  );

  const slotW = PLOT_W / Math.max(1, bars.length);
  const yOf = (v: number) => PAD.top + PLOT_H - (v / maxVal) * PLOT_H;
  const avgY = yOf(avgExpense);

  const ariaSummary = bars.map((b) => `${b.label} ${formatAmount(b.expense)}`).join('、');

  return (
    <div className="bar-chart">
      <div className="bar-readout num">
        {activeBar ? (
          <span>
            <b>{activeBar.fullLabel}</b>：支出 {formatAmount(activeBar.expense)}
            {isPaired && <> · 收入 {formatAmount(activeBar.income)}</>}
          </span>
        ) : (
          <span>
            {granularity === 'year' ? '月均支出' : '日均支出'} {formatAmount(Math.round(avgExpense))}
          </span>
        )}
        {isPaired && (
          <span className="bar-keys" aria-hidden="true">
            <span className="bar-key"><i className="sw-inc" />收入</span>
            <span className="bar-key"><i className="sw-exp" />支出</span>
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`消費柱狀圖：${ariaSummary}`}
      >
        {/* Horizontal gridlines */}
        <g className="grid">
          {[0, 0.5, 1].map((t) => {
            const y = PAD.top + PLOT_H * (1 - t);
            return (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} />
                <text className="axis-y" x={PAD.left - 6} y={y + 4} textAnchor="end">
                  {t === 0 ? '0' : axisLabel(maxVal * t)}
                </text>
              </g>
            );
          })}
        </g>

        {/* Average expense dashed line */}
        {avgExpense > 0 && (
          <line
            className="avg-line"
            x1={PAD.left}
            x2={W - PAD.right}
            y1={avgY}
            y2={avgY}
          />
        )}

        {/* Bars */}
        {bars.map((b, i) => {
          const xCenter = PAD.left + slotW * (i + 0.5);
          const isSelected = activeBar?.key === b.key;

          if (isPaired) {
            const bw = Math.min(13, slotW * 0.34);
            const incH = Math.max(b.income > 0 ? 2 : 0, (b.income / maxVal) * PLOT_H);
            const expH = Math.max(b.expense > 0 ? 2 : 0, (b.expense / maxVal) * PLOT_H);
            return (
              <g
                key={b.key}
                className={`bar-slot${isSelected ? ' is-active' : ''}`}
                onClick={() => setActiveKey((k) => (k === b.key ? null : b.key))}
              >
                <rect
                  x={PAD.left + slotW * i}
                  y={PAD.top}
                  width={slotW}
                  height={PLOT_H}
                  fill="transparent"
                />
                <rect
                  className="bar-inc"
                  x={xCenter - bw - 1}
                  y={PAD.top + PLOT_H - incH}
                  width={bw}
                  height={incH}
                  rx={2}
                />
                <rect
                  className="bar-exp"
                  x={xCenter + 1}
                  y={PAD.top + PLOT_H - expH}
                  width={bw}
                  height={expH}
                  rx={2}
                />
                <text className="axis-x" x={xCenter} y={H - 8} textAnchor="middle">
                  {b.label}
                </text>
              </g>
            );
          }

          const bw = Math.min(28, slotW * 0.52);
          const expH = Math.max(b.expense > 0 ? 3 : 0, (b.expense / maxVal) * PLOT_H);
          return (
            <g
              key={b.key}
              className={`bar-slot${isSelected ? ' is-active' : ''}${b.highlight ? ' is-hl' : ''}`}
              onClick={() => setActiveKey((k) => (k === b.key ? null : b.key))}
            >
              <rect
                x={PAD.left + slotW * i}
                y={PAD.top}
                width={slotW}
                height={PLOT_H}
                fill="transparent"
              />
              <rect
                className="bar-exp"
                x={xCenter - bw / 2}
                y={PAD.top + PLOT_H - expH}
                width={bw}
                height={expH}
                rx={3}
              />
              <text className="axis-x" x={xCenter} y={H - 8} textAnchor="middle">
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
