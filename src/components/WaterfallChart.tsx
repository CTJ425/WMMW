import React from 'react';
import { formatAmount } from '../lib/format';

// 結餘怎麼累積: one row per step (a month's net), floating from the running total before it to the
// one after it, closed by a total row under a double rule. Rows are HTML, so labels never shrink
// or get cut on a phone.

export interface WaterfallStep {
  key: string;
  label: string;
  value: number;
}

interface WaterfallChartProps {
  steps: WaterfallStep[];
  totalLabel: string;
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatAmount(Math.abs(n))}`;

export const WaterfallChart: React.FC<WaterfallChartProps> = ({ steps, totalLabel }) => {
  let running = 0;
  const rows = steps.map((s) => {
    const from = running;
    running += s.value;
    return { ...s, from, to: running };
  });
  const total = running;
  const lo = Math.min(0, ...rows.map((r) => Math.min(r.from, r.to)));
  const hi = Math.max(0, ...rows.map((r) => Math.max(r.from, r.to)));
  const span = hi - lo || 1;
  const pos = (v: number) => ((v - lo) / span) * 100;

  const label = `收支瀑布圖：${rows.map((r) => `${r.label} ${signed(r.value)}`).join('、')}、${totalLabel} ${signed(total)}`;

  return (
    <div className="wf" role="img" aria-label={label}>
      {rows.map((r) => {
        const a = Math.min(r.from, r.to);
        const b = Math.max(r.from, r.to);
        return (
          <div key={r.key} className="wf-row" aria-hidden="true">
            <span className="wf-label">{r.label}</span>
            <span className="wf-track">
              <i className="wf-zero" style={{ left: `${pos(0)}%` }} />
              <b
                className={`wf-bar${r.value < 0 ? ' is-neg' : ''}`}
                style={{ left: `${pos(a)}%`, width: `${Math.max(pos(b) - pos(a), 0.6)}%` }}
              />
            </span>
            <span className={`wf-value num${r.value < 0 ? ' over' : ''}`}>{signed(r.value)}</span>
          </div>
        );
      })}
      <div className="wf-row is-total" aria-hidden="true">
        <span className="wf-label">{totalLabel}</span>
        <span className="wf-track">
          <i className="wf-zero" style={{ left: `${pos(0)}%` }} />
          <b
            className={`wf-bar is-total${total < 0 ? ' is-neg' : ''}`}
            style={{ left: `${pos(Math.min(0, total))}%`, width: `${Math.max(Math.abs(pos(total) - pos(0)), 0.6)}%` }}
          />
        </span>
        <span className={`wf-value num${total < 0 ? ' over' : ''}`}>{signed(total)}</span>
      </div>
    </div>
  );
};
