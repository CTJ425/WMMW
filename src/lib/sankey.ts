// Layout for the 錢從哪來、流去哪 Sankey: sources → one middle node (the period's money) → targets.
// The ledger never records which income paid for which expense, so no link joins a source to a target
// directly; everything passes through the middle node. The drill-down view (one expense group → its
// categories) has a single source, so it is laid out with `direct` and no middle node.

export type FlowTone = 'plain' | 'keep' | 'over' | 'draw';

export interface FlowItem {
  id: string;
  name: string;
  amount: number;
  tone?: FlowTone;
}

export interface FlowNode extends FlowItem {
  tone: FlowTone;
  y: number;
  h: number;
}

export interface FlowLink {
  id: string;
  tone: FlowTone;
  d: string;
}

export interface SankeyLayout {
  left: FlowNode[];
  right: FlowNode[];
  /** The period's money; null in a `direct` layout. */
  mid: { x: number; y: number; h: number } | null;
  xLeft: number;
  xRight: number;
  links: FlowLink[];
}

export interface FlowSides {
  sources: FlowItem[];
  targets: FlowItem[];
}

/** Id of the item that `foldTail` folds the tail into. */
export const OTHER_ID = '__other';

/** Keeps the largest `max - 1` items and folds the rest into one 其他 item. */
export function foldTail(items: FlowItem[], max: number, otherName = '其他'): FlowItem[] {
  if (items.length <= max) return items;
  const head = items.slice(0, max - 1);
  const rest = items.slice(max - 1).reduce((sum, i) => sum + i.amount, 0);
  return [...head, { id: OTHER_ID, name: otherName, amount: rest }];
}

/**
 * Balances both sides: income left, expense groups right. A surplus appears on the right as 結餘
 * (tone keep); a deficit appears on the left as 動用存款 (tone draw), so both columns add up.
 */
export function balanceFlows(incomes: FlowItem[], expenses: FlowItem[]): FlowSides {
  const inc = incomes.filter((i) => i.amount > 0);
  const exp = expenses.filter((e) => e.amount > 0);
  const totalIn = inc.reduce((s, i) => s + i.amount, 0);
  const totalOut = exp.reduce((s, e) => s + e.amount, 0);
  const net = totalIn - totalOut;
  return {
    sources: net < 0 ? [...inc, { id: '__draw', name: '動用存款', amount: -net, tone: 'draw' }] : inc,
    targets: net > 0 ? [...exp, { id: '__keep', name: '結餘', amount: net, tone: 'keep' }] : exp,
  };
}

function ribbon(xa: number, ya: number, xb: number, yb: number, h: number): string {
  const c = (xa + xb) / 2;
  return (
    `M${xa},${ya}C${c},${ya} ${c},${yb} ${xb},${yb}` +
    `L${xb},${yb + h}C${c},${yb + h} ${c},${ya + h} ${xa},${ya + h}Z`
  );
}

export function layoutSankey(
  sides: FlowSides,
  opts: {
    width: number;
    height: number;
    nodeW: number;
    padLeft: number;
    padRight: number;
    gap: number;
    /** One source straight to its targets, without the middle node. */
    direct?: boolean;
  },
): SankeyLayout | null {
  const { sources, targets } = sides;
  const total = sources.reduce((s, i) => s + i.amount, 0);
  if (total <= 0 || targets.length === 0 || opts.width <= 0) return null;

  const { width, height, nodeW, padLeft, padRight, gap } = opts;
  const k = Math.min(
    (height - gap * (sources.length - 1)) / total,
    (height - gap * (targets.length - 1)) / total,
  );
  const column = (items: FlowItem[]): FlowNode[] => {
    const span = total * k + gap * (items.length - 1);
    let y = (height - span) / 2;
    return items.map((i) => {
      const node = { ...i, tone: i.tone ?? 'plain', y, h: i.amount * k };
      y += node.h + gap;
      return node;
    });
  };

  const left = column(sources);
  const right = column(targets);
  const xLeft = padLeft;
  const xRight = width - padRight - nodeW;
  const links: FlowLink[] = [];
  if (opts.direct && left.length === 1) {
    let from = left[0].y;
    for (const n of right) {
      links.push({ id: `out-${n.id}`, tone: n.tone, d: ribbon(xLeft + nodeW, from, xRight, n.y, n.h) });
      from += n.h;
    }
    return { left, right, mid: null, xLeft, xRight, links };
  }

  const mid = { x: (xLeft + xRight) / 2, y: (height - total * k) / 2, h: total * k };
  let off = mid.y;
  for (const n of left) {
    links.push({ id: `in-${n.id}`, tone: n.tone, d: ribbon(xLeft + nodeW, n.y, mid.x, off, n.h) });
    off += n.h;
  }
  off = mid.y;
  for (const n of right) {
    links.push({ id: `out-${n.id}`, tone: n.tone, d: ribbon(mid.x + nodeW, off, xRight, n.y, n.h) });
    off += n.h;
  }
  return { left, right, mid, xLeft, xRight, links };
}

/** Label centres for one column, pushed apart so two-line labels never overlap. */
export function spreadLabels(nodes: FlowNode[], minGap: number, height: number): number[] {
  const ys = nodes.map((n) => n.y + n.h / 2);
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + minGap);
  const overflow = ys.length ? ys[ys.length - 1] - (height - minGap / 2) : 0;
  if (overflow > 0) {
    ys[ys.length - 1] -= overflow;
    for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - minGap);
  }
  return ys;
}

/**
 * Tap targets for one column: each band spans its node and its label (`above`/`below` the label
 * centre), clamped to the chart and split at the midpoint where neighbours would overlap.
 */
export function hitBands(
  nodes: FlowNode[],
  labelYs: number[],
  label: { above: number; below: number },
  height: number,
): { top: number; bottom: number }[] {
  const bands = nodes.map((n, i) => ({
    top: Math.max(0, Math.min(n.y, labelYs[i] - label.above)),
    bottom: Math.min(height, Math.max(n.y + n.h, labelYs[i] + label.below)),
  }));
  for (let i = 1; i < bands.length; i++) {
    if (bands[i].top < bands[i - 1].bottom) {
      const mid = (bands[i].top + bands[i - 1].bottom) / 2;
      bands[i - 1].bottom = mid;
      bands[i].top = mid;
    }
  }
  return bands;
}
