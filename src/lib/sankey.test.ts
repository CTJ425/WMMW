import { describe, expect, it } from 'vitest';
import { balanceFlows, foldTail, layoutSankey, ROW_H, spreadLabels } from './sankey';

const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);

describe('balanceFlows', () => {
  it('adds 結餘 on the right when income exceeds spending', () => {
    const { sources, targets } = balanceFlows(
      [{ id: 'pay', name: '薪資', amount: 50000 }],
      [{ id: 'food', name: '餐食', amount: 400 }, { id: 'move', name: '交通', amount: 900 }],
    );
    expect(targets.at(-1)).toMatchObject({ name: '結餘', amount: 48700, tone: 'keep' });
    expect(sum(sources)).toBe(sum(targets));
  });

  it('adds 動用存款 on the left when spending exceeds income', () => {
    const { sources, targets } = balanceFlows(
      [{ id: 'pay', name: '薪資', amount: 1000 }],
      [{ id: 'trip', name: '旅遊', amount: 2500 }],
    );
    expect(sources.at(-1)).toMatchObject({ name: '動用存款', amount: 1500, tone: 'draw' });
    expect(targets.map((t) => t.name)).toEqual(['旅遊']);
    expect(sum(sources)).toBe(sum(targets));
  });

  it('drops zero items', () => {
    const { sources } = balanceFlows([{ id: 'a', name: 'A', amount: 0 }], [{ id: 'b', name: 'B', amount: 10 }]);
    expect(sources.map((s) => s.name)).toEqual(['動用存款']);
  });
});

describe('foldTail', () => {
  it('folds everything past the limit into 其他 and keeps the total', () => {
    const items = [5, 4, 3, 2, 1].map((n) => ({ id: `g${n}`, name: `G${n}`, amount: n }));
    const folded = foldTail(items, 3);
    expect(folded.map((i) => i.name)).toEqual(['G5', 'G4', '其他']);
    expect(sum(folded)).toBe(15);
  });
});

describe('layoutSankey', () => {
  const sides = balanceFlows(
    [{ id: 'pay', name: '薪資', amount: 600 }, { id: 'bonus', name: '獎金', amount: 400 }],
    [
      {
        id: 'food',
        name: '餐食',
        amount: 690,
        children: [{ id: 'lunch', name: '午餐', amount: 685 }, { id: 'tea', name: '飲料', amount: 5 }],
      },
      { id: 'move', name: '交通', amount: 10, children: [{ id: 'mrt', name: '捷運', amount: 10 }] },
    ],
  );
  const opts = { width: 400, minFlow: 200, nodeW: 10, padLeft: 60, padRight: 80, gap: 8, groupColumn: true };
  const layout = layoutSankey(sides, opts)!;
  const height = (ns: { h: number }[]) => ns.reduce((s, n) => s + n.h, 0);

  it('draws every column to the same scale; 結餘 skips the group column', () => {
    expect(height(layout.left)).toBeCloseTo(layout.mid.h);
    expect(height(layout.groups)).toBeCloseTo(layout.mid.h * 0.7);
    expect(layout.groups.map((n) => n.id)).toEqual(['food', 'move']);
    expect(height(layout.leaves)).toBeCloseTo(layout.mid.h);
    expect(layout.left[0].h / layout.left[1].h).toBeCloseTo(1.5);
  });

  it('shows every category under its group, and 結餘 as a flow of its own', () => {
    expect(layout.rows.map((r) => [r.kind, r.name])).toEqual([
      ['group', '餐食'],
      ['category', '午餐'],
      ['category', '飲料'],
      ['group', '交通'],
      ['category', '捷運'],
      ['group', '結餘'],
    ]);
    expect(layout.leaves.map((n) => n.id)).toEqual(['lunch', 'tea', 'mrt', '__keep']);
  });

  it('levels 結餘 out before the group column, so it never crosses a group', () => {
    const keep = layout.leaves.at(-1)!;
    const d = layout.links.find((l) => l.id === 'out-__keep')!.d;
    expect(d).toContain(` ${layout.xGroup},${keep.y}L${layout.xRight},${keep.y}`);
  });

  it('gives every label its own row, however small the amount, level with its node', () => {
    const ys = layout.rows.map((r) => r.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(ROW_H - 1e-9);
    const tea = layout.leaves[1];
    expect(layout.rows[2].y).toBeCloseTo(tea.y + tea.h / 2);
  });

  it('grows with the number of rows and keeps everything inside', () => {
    const many = balanceFlows(
      [{ id: 'pay', name: '薪資', amount: 9000 }],
      Array.from({ length: 9 }, (_, g) => ({
        id: `g${g}`,
        name: `G${g}`,
        amount: 40,
        children: Array.from({ length: 4 }, (_, c) => ({ id: `g${g}c${c}`, name: `C${c}`, amount: 10 })),
      })),
    );
    const tall = layoutSankey(many, opts)!;
    expect(tall.rows).toHaveLength(9 * 5 + 1);
    expect(tall.height).toBeGreaterThan(layout.height);
    for (const l of [layout, tall]) {
      for (const n of [...l.left, ...l.groups, ...l.leaves, l.mid]) {
        expect(n.y).toBeGreaterThanOrEqual(-1e-9);
        expect(n.y + n.h).toBeLessThanOrEqual(l.height + 1e-9);
      }
      for (const r of l.rows) {
        expect(r.y).toBeGreaterThanOrEqual(ROW_H / 2 - 1e-9);
        expect(r.y).toBeLessThanOrEqual(l.height - ROW_H / 2 + 1e-9);
      }
    }
  });

  it('without the group column, the money runs straight to the categories', () => {
    const narrow = layoutSankey(sides, { ...opts, groupColumn: false })!;
    expect(narrow.groups).toEqual([]);
    // 2 sources + 4 leaves; the wide layout adds one ribbon per group.
    expect(narrow.links).toHaveLength(6);
    expect(layout.links).toHaveLength(8);
    expect(narrow.xRight + 10).toBe(400 - 80);
  });

  it('returns null when there is nothing to draw', () => {
    expect(layoutSankey({ sources: [], targets: [] }, opts)).toBeNull();
  });
});

describe('spreadLabels', () => {
  it('pushes crowded labels apart and keeps them inside the box', () => {
    const nodes = [0, 2, 4].map((y) => ({ id: String(y), name: '', amount: 1, tone: 'plain' as const, y, h: 2 }));
    const ys = spreadLabels(nodes, 30, 100);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(30);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(30);
    expect(ys[2]).toBeLessThanOrEqual(85);
  });
});
