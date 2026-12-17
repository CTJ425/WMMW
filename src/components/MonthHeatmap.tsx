import React, { useMemo, useState } from 'react';
import { formatAmount } from '../lib/format';
import type { PeriodSeriesPoint } from '../lib/types';

interface MonthHeatmapProps {
  year: number;
  /** 0-indexed month */
  month: number;
  today: string;
  series: PeriodSeriesPoint[];
}

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];

interface DayCell {
  dateStr: string;
  day: number;
  weekday: string;
  amount: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

function intensityLevel(amount: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (amount <= 0 || max <= 0) return 0;
  const r = amount / max;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

export const MonthHeatmap: React.FC<MonthHeatmapProps> = ({ year, month, today, series }) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { leadingBlanks, cells, maxDay, activeDays } = useMemo(() => {
    const map = new Map<string, number>();
    for (const pt of series) {
      map.set(pt.bucket_date.slice(0, 10), pt.expense_total);
    }

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let max = 0;
    let active = 0;

    const raw: { dateStr: string; day: number; weekday: string; amount: number }[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const amount = map.get(dateStr) ?? 0;
      if (amount > max) max = amount;
      if (amount > 0) active += 1;
      const wd = WEEKDAY_HEADERS[new Date(year, month, d).getDay()];
      raw.push({ dateStr, day: d, weekday: wd, amount });
    }

    const list: DayCell[] = raw.map((item) => ({
      ...item,
      level: intensityLevel(item.amount, max),
      isToday: item.dateStr === today,
      isFuture: item.dateStr > today,
    }));

    return { leadingBlanks: firstWeekday, cells: list, maxDay: max, activeDays: active };
  }, [year, month, today, series]);

  const selectedCell = useMemo(
    () => cells.find((c) => c.dateStr === selectedDate) ?? null,
    [cells, selectedDate],
  );

  return (
    <div className="heatmap">
      <div className="heatmap-bar num">
        {selectedCell ? (
          <span>
            <b>
              {month + 1}/{selectedCell.day}（{selectedCell.weekday}）
            </b>
            ：{selectedCell.amount > 0 ? `支出 ${formatAmount(selectedCell.amount)}` : '無支出'}
          </span>
        ) : (
          <span>
            本月有消費 {activeDays} 天{maxDay > 0 ? ` · 單日最高 ${formatAmount(maxDay)}` : ''}
          </span>
        )}
        <span className="heatmap-scale" aria-hidden="true">
          <span>少</span>
          <i className="hm-l0" />
          <i className="hm-l1" />
          <i className="hm-l2" />
          <i className="hm-l3" />
          <i className="hm-l4" />
          <span>多</span>
        </span>
      </div>

      <div className="heatmap-grid" role="grid" aria-label={`${year} 年 ${month + 1} 月每日消費熱力圖`}>
        {WEEKDAY_HEADERS.map((wd) => (
          <div key={wd} className="hm-head" role="columnheader">
            {wd}
          </div>
        ))}
        {Array.from({ length: leadingBlanks }).map((_, i) => (
          <div key={`blank-${i}`} className="hm-blank" aria-hidden="true" />
        ))}
        {cells.map((cell) => {
          const isSelected = selectedCell?.dateStr === cell.dateStr;
          return (
            <button
              key={cell.dateStr}
              type="button"
              className={`hm-cell hm-l${cell.level}${cell.isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}${cell.isFuture ? ' is-future' : ''}`}
              aria-label={`${month + 1} 月 ${cell.day} 日，支出 ${formatAmount(cell.amount)}`}
              aria-pressed={isSelected}
              disabled={cell.isFuture}
              onClick={() => setSelectedDate((prev) => (prev === cell.dateStr ? null : cell.dateStr))}
            >
              <span className="hm-day num">{cell.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
