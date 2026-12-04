import React, { useEffect, useRef, useState } from 'react';
import { formatAmount } from '../lib/format';
import { axisValue, type TrendPoint } from '../lib/trend';

// 支出趨勢 line (docs/UI-SPEC.md §7.3; artifacts/app.html trendChart()).

const SMALL = { w: 360, h: 200 };
const LARGE = { w: 640, h: 220 };
const WIDE_FROM = 700;
const PAD = { l: 44, r: 16, t: 24, b: 30 };

/** Container width via ResizeObserver; 0 where it is unavailable (jsdom). */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export const TrendChart: React.FC<{ points: TrendPoint[] }> = ({ points }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const { w: W, h: H } = useWidth(boxRef) >= WIDE_FROM ? LARGE : SMALL;

  const max = Math.max(1, ...points.map((p) => p.value)) * 1.12;
  const plotH = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + plotH * (1 - v / max);
  const step = points.length > 1 ? (W - PAD.l - PAD.r) / (points.length - 1) : 0;
  const x = (i: number) => (points.length > 1 ? PAD.l + i * step : (PAD.l + W - PAD.r) / 2);
  const xy = points.map((p, i) => [x(i), y(p.value)] as const);
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const last = points.length - 1;

  const label = `支出趨勢：${points.map((p) => `${p.label} ${formatAmount(p.value)}`).join('、')}`;

  return (
    <div className="chart" ref={boxRef}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <g className="grid">
          {ticks.map((t) => (
            <line key={t} x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
          ))}
        </g>
        <g className="axis" aria-hidden="true">
          {ticks.map((t) => (
            <text key={t} x={PAD.l - 8} y={y(t) + 4} textAnchor="end">
              {axisValue(t)}
            </text>
          ))}
          {points.map((p, i) =>
            // The last label ends inside the right padding so 「2026 至今」 is not clipped;
            // short labels such as 「11月」 still sit roughly under their point.
            i === last && points.length > 1 ? (
              <text key={p.key} x={x(i) + PAD.r - 2} y={H - 8} textAnchor="end">
                {p.label}
              </text>
            ) : (
              <text key={p.key} x={x(i)} y={H - 8} textAnchor="middle">
                {p.label}
              </text>
            ),
          )}
        </g>
        {points.length > 1 && (
          <polyline className="ln" points={xy.map((p) => p.join(',')).join(' ')} />
        )}
        {xy.map(([cx, cy], i) => (
          <circle
            key={points[i].key}
            className={`st${i === last ? ' cur' : ''}`}
            cx={cx}
            cy={cy}
            r={i === last ? 7 : 5}
          />
        ))}
        {last >= 0 && (
          <text
            className="val num"
            x={xy[last][0]}
            y={xy[last][1] - 14}
            textAnchor={points.length > 1 ? 'end' : 'middle'}
            aria-hidden="true"
          >
            {formatAmount(points[last].value)}
          </text>
        )}
      </svg>
    </div>
  );
};
