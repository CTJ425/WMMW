import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatAmount } from '../lib/format';
import { balanceFlows, foldTail, layoutSankey, ROW_H, spreadLabels, type FlowNode } from '../lib/sankey';

// 錢從哪來、流去哪: income categories → the period's money → expense groups → their categories, and
// 結餘. Every category is listed under its group; the chart grows taller instead of hiding any. Phones
// have no room for the group column, so there each group's ribbons fan out from the middle node.
// The exact numbers sit one disclosure below the picture (charts first, DESIGN.md).

export interface FlowCategory {
  id: string;
  name: string;
  amount: number;
}

export interface FlowGroup {
  id: string;
  name: string;
  amount: number;
  categories: FlowCategory[];
}

interface SankeyChartProps {
  incomes: FlowCategory[];
  groups: FlowGroup[];
  /** Expense groups that are over their budget this period; drawn in the error colour. */
  overGroupIds?: Set<string>;
}

const MAX_SOURCES = 4;
const MIN_FLOW_WIDE = 260;
const MIN_FLOW_NARROW = 300;
const NODE_W = 8;
const PAD_Y = 14;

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

const NODE_FILL: Record<FlowNode['tone'], string> = {
  plain: 'var(--ink)',
  keep: 'var(--line)',
  over: 'var(--over)',
  draw: 'var(--over)',
};

const LINK_CLASS: Record<FlowNode['tone'], string> = {
  plain: 'sk-link',
  keep: 'sk-link is-keep',
  over: 'sk-link is-over',
  draw: 'sk-link is-over',
};

export const SankeyChart: React.FC<SankeyChartProps> = ({ incomes, groups, overGroupIds }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const width = useWidth(boxRef);
  const [focus, setFocus] = useState<string | null>(null);
  const totalIn = incomes.reduce((s, i) => s + i.amount, 0);
  const totalOut = groups.reduce((s, g) => s + g.amount, 0);
  const net = totalIn - totalOut;

  const sides = useMemo(
    () =>
      balanceFlows(
        foldTail([...incomes].sort((a, b) => b.amount - a.amount), MAX_SOURCES, '其他收入'),
        [...groups]
          .sort((a, b) => b.amount - a.amount)
          .map((g) => ({
            id: g.id,
            name: g.name,
            amount: g.amount,
            tone: overGroupIds?.has(g.id) ? 'over' : 'plain',
            children: g.categories.filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount),
          })),
      ),
    [incomes, groups, overGroupIds],
  );

  const narrow = width > 0 && width < 560;
  const padLeft = narrow ? 64 : 136;
  const padRight = narrow ? 132 : 208;
  const layout = useMemo(
    () =>
      layoutSankey(sides, {
        width,
        minFlow: narrow ? MIN_FLOW_NARROW : MIN_FLOW_WIDE,
        nodeW: NODE_W,
        padLeft,
        padRight,
        gap: 12,
        groupColumn: !narrow,
      }),
    [sides, width, narrow, padLeft, padRight],
  );

  const pct = (n: number) => (totalIn > 0 ? `${((n / totalIn) * 100).toFixed(1)}%` : '');
  const summary =
    `收入 ${formatAmount(totalIn)}，支出 ${formatAmount(totalOut)}，` +
    (net >= 0 ? `結餘 ${formatAmount(net)}` : `動用存款 ${formatAmount(-net)}`);
  const leftYs = layout ? spreadLabels(layout.left, narrow ? 32 : 20, layout.height) : [];
  const bar = (n: FlowNode, x: number) => (
    <rect key={n.id} x={x} y={n.y} width={NODE_W} height={Math.max(n.h, 1)} fill={NODE_FILL[n.tone]} />
  );

  return (
    <div className="sankey">
      <div className="sankey-box" ref={boxRef}>
        {layout && (
          <div className="sankey-stage">
            <svg
              className="sankey-svg"
              width={width}
              height={layout.height + PAD_Y * 2}
              viewBox={`0 ${-PAD_Y} ${width} ${layout.height + PAD_Y * 2}`}
              role="img"
              aria-label={`錢從哪來、流去哪：${summary}`}
              onPointerLeave={() => setFocus(null)}
            >
              {layout.links.map((l) => (
                <path
                  key={l.id}
                  d={l.d}
                  className={LINK_CLASS[l.tone]}
                  style={focus && l.owner !== focus ? { opacity: 0.3 } : undefined}
                  onPointerEnter={() => setFocus(l.owner)}
                />
              ))}
              {layout.left.map((n) => bar(n, layout.xLeft))}
              <rect x={layout.mid.x} y={layout.mid.y} width={NODE_W} height={layout.mid.h} fill="var(--ink)" />
              {layout.groups.map((n) => bar(n, layout.xGroup))}
              {layout.leaves.map((n) => bar(n, layout.xRight))}

              {layout.left.map((n, i) => {
                const x = layout.xLeft - 8;
                return narrow ? (
                  <text key={n.id} className="sk-label" x={x} y={leftYs[i]} textAnchor="end">
                    <tspan x={x} dy="-0.2em">{n.name}</tspan>
                    <tspan x={x} dy="1.25em" className="sk-value">{formatAmount(n.amount)}</tspan>
                  </text>
                ) : (
                  <text key={n.id} className="sk-label" x={x} y={leftYs[i]} dy="0.35em" textAnchor="end">
                    {n.name}
                    <tspan className="sk-value" dx="8">{formatAmount(n.amount)}</tspan>
                  </text>
                );
              })}
            </svg>
            {/* HTML, not SVG text: a long name shortens with an ellipsis and the amount stays whole. */}
            {layout.rows.map((r) => (
              <div
                key={`${r.kind}-${r.id}`}
                className={`sk-row is-${r.kind} is-${r.tone}`}
                style={{
                  left: layout.xRight + NODE_W + 6,
                  top: r.y - ROW_H / 2 + PAD_Y,
                  width: padRight - 6,
                  height: ROW_H,
                }}
              >
                <span className="sk-row-name">{r.name}</span>
                <span className="sk-row-value num">
                  {formatAmount(r.amount)}
                  {!narrow && pct(r.amount) && `・${pct(r.amount)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <details className="chart-more">
        <summary>看明細</summary>
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">項目</th>
              <th scope="col">金額</th>
              <th scope="col">佔收入</th>
            </tr>
          </thead>
          <tbody>
            {[...incomes].sort((a, b) => b.amount - a.amount).map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td className="num">{formatAmount(i.amount)}</td>
                <td className="num">{pct(i.amount)}</td>
              </tr>
            ))}
            <tr className="is-sub">
              <td>收入合計</td>
              <td className="num">{formatAmount(totalIn)}</td>
              <td />
            </tr>
            {[...groups].sort((a, b) => b.amount - a.amount).map((g) => (
              <React.Fragment key={g.id}>
                <tr className="is-group">
                  <td>
                    {g.name}
                    {overGroupIds?.has(g.id) && <span className="tag-over">超支</span>}
                    <Link to={`/transactions?group=${encodeURIComponent(g.id)}`} className="drill-link">
                      <span className="vh">查看「{g.name}」明細</span>
                      <span aria-hidden="true">明細</span>
                    </Link>
                  </td>
                  <td className="num">−{formatAmount(g.amount)}</td>
                  <td className="num">{pct(g.amount)}</td>
                </tr>
                {g.categories.map((c) => (
                  <tr key={c.id} className="is-cat">
                    <td>{c.name}</td>
                    <td className="num">−{formatAmount(c.amount)}</td>
                    <td />
                  </tr>
                ))}
              </React.Fragment>
            ))}
            <tr className="is-total">
              <td>{net >= 0 ? '結餘' : '動用存款'}</td>
              <td className="num">{net >= 0 ? '+' : '−'}{formatAmount(Math.abs(net))}</td>
              <td className="num">{net >= 0 ? pct(net) : ''}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>
  );
};
