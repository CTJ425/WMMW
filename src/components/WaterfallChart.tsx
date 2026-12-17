import React, { useMemo, useState } from 'react';
import { formatAmount, getGroupCssVar } from '../lib/format';
import type { GroupBreakdown } from './DonutChart';

interface WaterfallStep {
  key: string;
  label: string;
  value: number;
  startY: number;
  endY: number;
  kind: 'income' | 'expense' | 'net';
  color: string;
}

interface WaterfallChartProps {
  income: number;
  groups: GroupBreakdown[];
  net: number;
}

const MAX_GROUPS = 4;
const W = 560;
const H = 220;
const PAD = { top: 24, right: 14, bottom: 32, left: 46 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

function axisLabel(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 10_000) return `${sign}${Math.round(abs / 1_000)}k`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${sign}${Math.round(abs)}`;
}

function shortLabel(name: string): string {
  return name.length > 4 ? `${name.slice(0, 4)}…` : name;
}

export const WaterfallChart: React.FC<WaterfallChartProps> = ({ income, groups, net }) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const steps = useMemo<WaterfallStep[]>(() => {
    const out: WaterfallStep[] = [];
    let running = 0;

    if (income > 0) {
      out.push({
        key: 'income',
        label: '總收入',
        value: income,
        startY: 0,
        endY: income,
        kind: 'income',
        color: 'var(--income)',
      });
      running = income;
    }

    const head = groups.slice(0, MAX_GROUPS);
    const tail = groups.slice(MAX_GROUPS);
    for (const g of head) {
      const next = running - g.amount;
      out.push({
        key: g.id,
        label: g.name,
        value: -g.amount,
        startY: running,
        endY: next,
        kind: 'expense',
        color: getGroupCssVar(g.color),
      });
      running = next;
    }

    if (tail.length > 0) {
      const rest = tail.reduce((s, g) => s + g.amount, 0);
      if (rest > 0) {
        const next = running - rest;
        out.push({
          key: 'other',
          label: '其他支出',
          value: -rest,
          startY: running,
          endY: next,
          kind: 'expense',
          color: 'var(--rule-2)',
        });
        running = next;
      }
    }

    out.push({
      key: 'net',
      label: '結餘',
      value: net,
      startY: 0,
      endY: net,
      kind: 'net',
      color: net < 0 ? 'var(--over)' : 'var(--income)',
    });

    return out;
  }, [income, groups, net]);

  const { minVal, maxVal } = useMemo(() => {
    let min = 0;
    let max = 0;
    for (const s of steps) {
      min = Math.min(min, s.startY, s.endY);
      max = Math.max(max, s.startY, s.endY);
    }
    if (min === 0 && max === 0) return { minVal: 0, maxVal: 1000 };
    const padTop = max > 0 ? max * 0.14 : 0;
    const padBottom = min < 0 ? Math.abs(min) * 0.14 : 0;
    return { minVal: min - padBottom, maxVal: max + padTop };
  }, [steps]);

  const activeStep = useMemo(
    () => steps.find((s) => s.key === activeKey) ?? null,
    [steps, activeKey],
  );

  const range = Math.max(1, maxVal - minVal);
  const yOf = (v: number) => PAD.top + ((maxVal - v) / range) * PLOT_H;
  const zeroY = yOf(0);
  const slotW = PLOT_W / Math.max(1, steps.length);
  const barW = Math.min(44, slotW * 0.56);

  const ticks = useMemo(() => {
    const list = [maxVal, 0];
    if (minVal < 0) list.push(minVal);
    else list.push(maxVal / 2);
    return [...new Set(list.map((v) => Math.round(v)))];
  }, [minVal, maxVal]);

  const ariaSummary = steps
    .map((s) => `${s.label} ${s.value >= 0 ? '+' : '−'}${formatAmount(Math.abs(s.value))}`)
    .join('、');

  return (
    <div className="wf-chart">
      <div className="bar-readout num">
        {activeStep ? (
          <span>
            <b>{activeStep.label}</b>：
            {activeStep.kind === 'expense'
              ? `−${formatAmount(Math.abs(activeStep.value))}`
              : `${activeStep.value >= 0 ? '+' : '−'}${formatAmount(Math.abs(activeStep.value))}`}
          </span>
        ) : (
          <span>
            現金流拆解：收入 {formatAmount(income)} → 結餘{' '}
            <b className={net < 0 ? 'over' : 'inc'}>
              {net > 0 ? '+' : net < 0 ? '−' : ''}
              {formatAmount(Math.abs(net))}
            </b>
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`收支瀑布圖：${ariaSummary}`}>
        {/* Gridlines */}
        <g className="grid">
          {ticks.map((v) => {
            const y = yOf(v);
            return (
              <g key={v}>
                <line
                  className={v === 0 ? 'wf-zero' : undefined}
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={y}
                  y2={y}
                />
                <text className="axis-y" x={PAD.left - 6} y={y + 4} textAnchor="end">
                  {axisLabel(v)}
                </text>
              </g>
            );
          })}
        </g>

        {/* Connector lines between consecutive steps */}
        {steps.slice(0, -1).map((s, i) => {
          const x1 = PAD.left + slotW * (i + 0.5) + barW / 2;
          const x2 = PAD.left + slotW * (i + 1.5) - barW / 2;
          const y = yOf(s.endY);
          return <line key={`conn-${s.key}`} className="wf-conn" x1={x1} x2={x2} y1={y} y2={y} />;
        })}

        {/* Zero line emphasize */}
        <line className="wf-zero" x1={PAD.left} x2={W - PAD.right} y1={zeroY} y2={zeroY} />

        {/* Step bars */}
        {steps.map((s, i) => {
          const xCenter = PAD.left + slotW * (i + 0.5);
          const yTop = Math.min(yOf(s.startY), yOf(s.endY));
          const yBot = Math.max(yOf(s.startY), yOf(s.endY));
          const h = Math.max(3, yBot - yTop);
          const isSelected = activeStep?.key === s.key;
          return (
            <g
              key={s.key}
              className={`wf-slot${isSelected ? ' is-active' : ''}`}
              onClick={() => setActiveKey((k) => (k === s.key ? null : s.key))}
            >
              <rect
                x={PAD.left + slotW * i}
                y={PAD.top}
                width={slotW}
                height={PLOT_H}
                fill="transparent"
              />
              <rect
                className="wf-bar"
                x={xCenter - barW / 2}
                y={yTop}
                width={barW}
                height={h}
                rx={3}
                fill={s.color}
              />
              <text className="wf-val" x={xCenter} y={yTop - 5} textAnchor="middle">
                {axisLabel(s.value)}
              </text>
              <text className="axis-x" x={xCenter} y={H - 8} textAnchor="middle">
                {shortLabel(s.label)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
