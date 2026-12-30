// Layout for the 錢從哪來、流去哪 Sankey: sources → one middle node (the period's money) → expense
// groups → their categories. The ledger never records which income paid for which expense, so no link
// joins a source to a target directly; everything passes through the middle node. Every category gets
// a label row of its own, so the chart grows with the number of categories instead of hiding them.

export type FlowTone = 'plain' | 'keep' | 'over' | 'draw';

export interface FlowItem {
  id: string;
  name: string;
  amount: number;
  tone?: FlowTone;
  /** A group's categories; without any, the item is a flow of its own (結餘). */
  children?: FlowItem[];
}

export interface FlowNode {
  id: string;
  name: string;
  amount: number;
  tone: FlowTone;
  y: number;
  h: number;
}

export interface FlowLink {
  id: string;
  /** The source or group this ribbon belongs to; one group's ribbons light up together. */
  owner: string;
  tone: FlowTone;
  d: string;
}

export interface FlowRow {
  id: string;
  kind: 'group' | 'category';
  name: string;
  amount: number;
  tone: FlowTone;
  /** Centre of the row. */
  y: number;
}

export interface SankeyLayout {
  height: number;
  left: FlowNode[];
  /** The period's money. */
  mid: { x: number; y: number; h: number };
  /** Empty without the group column. */
  groups: FlowNode[];
  leaves: FlowNode[];
  /** Labels of the right side, top to bottom. */
  rows: FlowRow[];
  xLeft: number;
  xGroup: number;
  xRight: number;
  links: FlowLink[];
}

/** Height of one label row. */
export const ROW_H = 18;
/** The ribbons keep at least this share of the label rows' height, so a long list still reads as a flow. */
const FLOW_SHARE = 0.6;

export interface FlowSides {
  sources: FlowItem[];
  targets: FlowItem[];
}

/** Id of the item that `foldTail` folds the tail into. */
const OTHER_ID = '__other';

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

/** A band of height `h` curving from `xa` to `xb`, then level to `xEnd`. */
function ribbon(xa: number, ya: number, xb: number, yb: number, h: number, xEnd = xb): string {
  const c = (xa + xb) / 2;
  return (
    `M${xa},${ya}C${c},${ya} ${c},${yb} ${xb},${yb}L${xEnd},${yb}` +
    `L${xEnd},${yb + h}L${xb},${yb + h}C${c},${yb + h} ${c},${ya + h} ${xa},${ya + h}Z`
  );
}

export function layoutSankey(
  sides: FlowSides,
  opts: {
    width: number;
    /** Least height of the whole flow; it grows with the number of label rows. */
    minFlow: number;
    nodeW: number;
    padLeft: number;
    padRight: number;
    gap: number;
    /** Draw a node per group between the middle and the categories; needs a wide chart. */
    groupColumn: boolean;
  },
): SankeyLayout | null {
  const { sources, targets } = sides;
  const total = sources.reduce((s, i) => s + i.amount, 0);
  if (total <= 0 || targets.length === 0 || opts.width <= 0) return null;

  const { width, minFlow, nodeW, padLeft, padRight, gap, groupColumn } = opts;
  const rowCount = targets.reduce((n, t) => n + 1 + (t.children?.length ?? 0), 0);
  const gaps = gap * (targets.length - 1);
  const flow = Math.max(minFlow, (rowCount * ROW_H + gaps) * FLOW_SHARE);
  const k = flow / total;
  const slot = (i: FlowItem) => Math.max(i.amount * k, ROW_H);
  const clusterH = (t: FlowItem) =>
    t.children?.length ? ROW_H + t.children.reduce((s, c) => s + slot(c), 0) : slot(t);
  const rightH = targets.reduce((s, t) => s + clusterH(t), 0) + gaps;
  const leftH = flow + gap * (sources.length - 1);
  const height = Math.max(rightH, leftH);

  const xLeft = padLeft;
  const xRight = width - padRight - nodeW;
  const step = (xRight - xLeft) / (groupColumn ? 3 : 2);
  const mid = { x: xLeft + step, y: (height - flow) / 2, h: flow };
  const xGroup = mid.x + step;
  const links: FlowLink[] = [];

  const left: FlowNode[] = [];
  let y = (height - leftH) / 2;
  let off = mid.y;
  for (const { id, name, amount, tone = 'plain' } of sources) {
    const h = amount * k;
    left.push({ id, name, amount, tone, y, h });
    links.push({ id: `in-${id}`, owner: id, tone, d: ribbon(xLeft + nodeW, y, mid.x, off, h) });
    y += h + gap;
    off += h;
  }

  const groups: FlowNode[] = [];
  const leaves: FlowNode[] = [];
  const rows: FlowRow[] = [];
  y = (height - rightH) / 2;
  off = mid.y;
  for (const t of targets) {
    const { id, name, amount, tone = 'plain' } = t;
    const h = amount * k;
    const bottom = y + clusterH(t);
    const grouped = Boolean(t.children?.length);
    if (grouped) {
      rows.push({ id, kind: 'group', name, amount, tone, y: y + ROW_H / 2 });
      y += ROW_H;
    }
    // Ribbons leave the middle node, or the group's own node when it is drawn.
    let fromX = mid.x;
    let from = off;
    if (groupColumn && grouped) {
      const gy = (y + bottom - h) / 2;
      groups.push({ id, name, amount, tone, y: gy, h });
      links.push({ id: `group-${id}`, owner: id, tone, d: ribbon(mid.x + nodeW, off, xGroup, gy, h) });
      fromX = xGroup;
      from = gy;
    }
    for (const c of grouped ? t.children! : [t]) {
      const ch = c.amount * k;
      const centre = y + slot(c) / 2;
      const leaf = { id: c.id, name: c.name, amount: c.amount, tone, y: centre - ch / 2, h: ch };
      leaves.push(leaf);
      rows.push({ id: c.id, kind: grouped ? 'category' : 'group', name: c.name, amount: c.amount, tone, y: centre });
      // 結餘 has no group node: it levels out where the group column stands, clear of the groups.
      const bendTo = groupColumn && !grouped ? xGroup : xRight;
      links.push({ id: `out-${c.id}`, owner: id, tone, d: ribbon(fromX + nodeW, from, bendTo, leaf.y, ch, xRight) });
      from += ch;
      y += slot(c);
    }
    off += h;
    y = bottom + gap;
  }
  return { height, left, mid, groups, leaves, rows, xLeft, xGroup, xRight, links };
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
