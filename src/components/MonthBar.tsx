import React from 'react';
import { Icon } from './Icon';

// Month switcher shared by 明細 and 本月 (docs/UI-SPEC.md §6, §7): never moves past the current month.

interface MonthBarProps {
  year: number;
  /** 0-indexed. */
  month: number;
  onShift: (delta: number) => void;
  /** Budget settings allow moving into future months; 明細 and 本月 do not. */
  allowFuture?: boolean;
}

export const MonthBar: React.FC<MonthBarProps> = ({
  year,
  month,
  onShift,
  allowFuture = false,
}) => {
  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth();
  return (
    <div className="month-bar">
      <button type="button" className="icon-btn" aria-label="上個月" onClick={() => onShift(-1)}>
        <Icon name="left" />
      </button>
      <span className="m num" aria-live="polite">
        {year} 年 {month + 1} 月
      </span>
      <button
        type="button"
        className="icon-btn"
        aria-label="下個月"
        disabled={!allowFuture && isCurrent}
        onClick={() => onShift(1)}
      >
        <Icon name="right" />
      </button>
    </div>
  );
};
