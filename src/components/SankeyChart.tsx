import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatAmount } from '../lib/format';
import {
  balanceFlows,
  foldTail,
  hitBands,
  layoutSankey,
  OTHER_ID,
  spreadLabels,
  type FlowItem,
  type FlowNode,
} from '../lib/sankey';

// 錢從哪來、流去哪: income categories → the period's money → expense groups and 結餘.
// Tapping an expense group drills into it: that group straight to its categories (其他支出 opens into
// the groups folded into it), with 「← 全部」 back. The tap targets are HTML buttons laid over the
// chart, outside its role="img", so screen readers reach them.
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
const MAX_TARGETS = 7;
const HEIGHT_WIDE = 300;
const HEIGHT_NARROW = 380;
const NODE_W = 8;
const PAD_Y = 14;
/** Label extent around its centre: narrow labels are two lines, wide ones one. */
const LABEL_NARROW = { above: 16, below: 20 };
const LABEL_WIDE = { above: 10, below: 10 };

interface DrillView {
  id: string;
  name: string;
  amount: number;
  tone: FlowNode['tone'];
  items: FlowItem[];
}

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
  const [drill, setDrill] = useState<string | null>(null);
  const ranked = useMemo(() => [...groups].sort((a, b) => b.amount - a.amount), [groups]);
  const folded = useMemo(() => (ranked.length > MAX_TARGETS ? ranked.slice(MAX_TARGETS - 1) : []), [ranked]);
  const drillable = useMemo(() => {
    const ids = new Set(ranked.filter((g) => g.categories.length > 0).map((g) => g.id));
    if (folded.length > 0) ids.add(OTHER_ID);
    return ids;
  }, [ranked, folded]);
  const drilled = useMemo<DrillView | null>(() => {
    if (drill === OTHER_ID && folded.length > 0) {
      return {
        id: OTHER_ID,
        name: '其他支出',
        amount: folded.reduce((s, g) => s + g.amount, 0),
        tone: 'plain',
        items: folded.map((g) => ({ id: g.id, name: g.name, amount: g.amount })),
      };
    }
    const g = groups.find((x) => x.id === drill);
    if (!g) return null;
    return {
      id: g.id,
      name: g.name,
      amount: g.amount,
      tone: overGroupIds?.has(g.id) ? 'over' : 'plain',
      items: g.categories
        .filter((c) => c.amount > 0)
        .sort((a, b) => b.amount - a.amount)
        .map((c) => ({ id: c.id, name: c.name, amount: c.amount })),
    };
  }, [drill, folded, groups, overGroupIds]);
  const openGroup = (id: string) => {
    if (!drillable.has(id)) return;
    setFocus(null);
    setDrill(id);
  };

  const totalIn = incomes.reduce((s, i) => s + i.amount, 0);
  const totalOut = groups.reduce((s, g) => s + g.amount, 0);
  const net = totalIn - totalOut;

  const sides = useMemo(() => {
    if (drilled) {
      return {
        sources: [{ id: drilled.id, name: drilled.name, amount: drilled.amount, tone: drilled.tone }],
        targets: foldTail(drilled.items, MAX_TARGETS, '其他分類'),
      };
    }
    const src: FlowItem[] = foldTail(
      [...incomes].sort((a, b) => b.amount - a.amount).map((i) => ({ id: i.id, name: i.name, amount: i.amount })),
      MAX_SOURCES,
      '其他收入',
    );
    const tgt: FlowItem[] = foldTail(
      ranked.map((g) => ({ id: g.id, name: g.name, amount: g.amount, tone: overGroupIds?.has(g.id) ? 'over' : 'plain' })),
      MAX_TARGETS,
      '其他支出',
    );
    return balanceFlows(src, tgt);
  }, [incomes, ranked, overGroupIds, drilled]);

  const narrow = width > 0 && width < 560;
  const chartH = narrow ? HEIGHT_NARROW : HEIGHT_WIDE;
  const padLeft = narrow ? 64 : 136;
  const padRight = narrow ? 84 : 176;
  const layout = useMemo(
    () =>
      layoutSankey(sides, {
        width,
        height: chartH,
        nodeW: NODE_W,
        padLeft,
        padRight,
        gap: 8,
        direct: Boolean(drilled),
      }),
    [sides, width, padLeft, padRight, chartH, drilled],
  );

  const pct = (n: number) => (totalIn > 0 ? `${((n / totalIn) * 100).toFixed(1)}%` : '');
  const pctOfGroup = (n: number) =>
    drilled && drilled.amount > 0 ? `${((n / drilled.amount) * 100).toFixed(1)}%` : '';
  const summary = drilled
    ? `「${drilled.name}」的分類：` +
      sides.targets.map((t) => `${t.name} ${formatAmount(t.amount)}`).join('、')
    : `收入 ${formatAmount(totalIn)}，支出 ${formatAmount(totalOut)}，` +
      (net >= 0 ? `結餘 ${formatAmount(net)}` : `動用存款 ${formatAmount(-net)}`);
  const canDrill = !drilled && layout?.right.some((n) => drillable.has(n.id));
  const share = (n: number) => (drilled ? pctOfGroup(n) : pct(n));

  const labelGap = narrow ? 32 : 20;
  const leftYs = layout ? spreadLabels(layout.left, labelGap, chartH) : [];
  const rightYs = layout ? spreadLabels(layout.right, labelGap, chartH) : [];
  const bands =
    layout && !drilled ? hitBands(layout.right, rightYs, narrow ? LABEL_NARROW : LABEL_WIDE, chartH) : [];

  return (
    <div className="sankey">
      {drilled && (
        <div className="sankey-drill">
          <button type="button" className="btn btn-sm" onClick={() => setDrill(null)}>
            ← 全部
          </button>
          <span>
            「{drilled.name}」的分類 <b className="num">{formatAmount(drilled.amount)}</b>
          </span>
        </div>
      )}
      <div className="sankey-box" ref={boxRef}>
        {layout && (
          <div className="sankey-stage">
            <svg
              className="sankey-svg"
              width={width}
              height={chartH + PAD_Y * 2}
              viewBox={`0 ${-PAD_Y} ${width} ${chartH + PAD_Y * 2}`}
              role="img"
              aria-label={drilled ? summary : `錢從哪來、流去哪：${summary}`}
              onPointerLeave={() => setFocus(null)}
            >
              {layout.links.map((l) => (
                <path
                  key={l.id}
                  d={l.d}
                  className={LINK_CLASS[l.tone]}
                  style={focus && l.id !== `in-${focus}` && l.id !== `out-${focus}` ? { opacity: 0.3 } : undefined}
                  onPointerEnter={() => setFocus(l.id.replace(/^(in|out)-/, ''))}
                  onClick={drilled ? undefined : () => openGroup(l.id.replace(/^out-/, ''))}
                />
              ))}
              {layout.left.map((n) => (
                <rect key={n.id} x={layout.xLeft} y={n.y} width={NODE_W} height={Math.max(n.h, 1)} fill={NODE_FILL[n.tone]} />
              ))}
              {layout.mid && (
                <rect x={layout.mid.x} y={layout.mid.y} width={NODE_W} height={layout.mid.h} fill="var(--ink)" />
              )}
              {layout.right.map((n) => (
                <rect key={n.id} x={layout.xRight} y={n.y} width={NODE_W} height={Math.max(n.h, 1)} fill={NODE_FILL[n.tone]} />
              ))}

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
              {layout.right.map((n, i) => {
                const x = layout.xRight + NODE_W + 8;
                const cls = `sk-label${n.tone === 'keep' ? ' is-keep' : ''}`;
                return narrow ? (
                  <text key={n.id} className={cls} x={x} y={rightYs[i]}>
                    <tspan x={x} dy="-0.2em">{n.name}</tspan>
                    <tspan x={x} dy="1.25em" className="sk-value">{formatAmount(n.amount)}</tspan>
                  </text>
                ) : (
                  <text key={n.id} className={cls} x={x} y={rightYs[i]} dy="0.35em">
                    {n.name}
                    <tspan className="sk-value" dx="8">
                      {formatAmount(n.amount)}
                      {share(n.amount) && `・${share(n.amount)}`}
                    </tspan>
                  </text>
                );
              })}
            </svg>
            {layout.right.map((n, i) =>
              !drilled && drillable.has(n.id) ? (
                <button
                  key={n.id}
                  type="button"
                  className="sk-hit"
                  style={{
                    left: layout.xRight - 4,
                    width: width - layout.xRight + 4,
                    top: bands[i].top + PAD_Y,
                    height: bands[i].bottom - bands[i].top,
                  }}
                  aria-label={`看「${n.name}」的分類`}
                  onClick={() => openGroup(n.id)}
                  onPointerEnter={() => setFocus(n.id)}
                />
              ) : null,
            )}
          </div>
        )}
      </div>
      {canDrill && <p className="sankey-hint">點右側的群組，看它的分類</p>}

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
