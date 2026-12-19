import { describe, expect, it } from 'vitest';
import { balanceFlows, foldTail, hitBands, layoutSankey, spreadLabels } from './sankey';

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

describe('layoutSankey direct (drill-down)', () => {
  it('links one group straight to its categories without a middle node', () => {
    const layout = layoutSankey(
      {
        sources: [{ id: 'food', name: '餐食', amount: 500 }],
        targets: [{ id: 'lunch', name: '午餐', amount: 300 }, { id: 'tea', name: '飲料', amount: 200 }],
      },
      { width: 400, height: 200, nodeW: 10, padLeft: 60, padRight: 80, gap: 8, direct: true },
    )!;
    expect(layout.mid).toBeNull();
    expect(layout.links.map((l) => l.id)).toEqual(['out-lunch', 'out-tea']);
    expect(layout.links[0].d.startsWith('M70,')).toBe(true);
  });
});

describe('layoutSankey', () => {
  const sides = balanceFlows(
    [{ id: 'pay', name: '薪資', amount: 600 }, { id: 'bonus', name: '獎金', amount: 400 }],
    [{ id: 'food', name: '餐食', amount: 700 }],
  );
  const layout = layoutSankey(sides, { width: 400, height: 200, nodeW: 10, padLeft: 60, padRight: 80, gap: 8 })!;

  it('gives both columns and the middle node the same total height', () => {
    const height = (ns: { h: number }[]) => ns.reduce((s, n) => s + n.h, 0);
    expect(height(layout.left)).toBeCloseTo(layout.mid!.h);
    expect(height(layout.right)).toBeCloseTo(layout.mid!.h);
    expect(layout.left[0].h / layout.left[1].h).toBeCloseTo(1.5);
  });

  it('stays inside the box and draws one ribbon per node', () => {
    for (const n of [...layout.left, ...layout.right]) {
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y + n.h).toBeLessThanOrEqual(200 + 1e-9);
    }
    expect(layout.xRight + 10).toBe(400 - 80);
    expect(layout.links).toHaveLength(4);
  });

  it('returns null when there is nothing to draw', () => {
    expect(layoutSankey({ sources: [], targets: [] }, { width: 400, height: 200, nodeW: 10, padLeft: 0, padRight: 0, gap: 8 })).toBeNull();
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

describe('hitBands', () => {
  const node = (y: number, h: number) => ({ id: `n${y}`, name: '', amount: h, tone: 'plain' as const, y, h });

  it('covers both the node and its label, even when the label was pushed away', () => {
    const [band] = hitBands([node(10, 4)], [60], { above: 16, below: 20 }, 300);
    expect(band.top).toBeLessThanOrEqual(10);
    expect(band.bottom).toBeGreaterThanOrEqual(80);
  });

  it('never lets two bands overlap, and stays inside the chart', () => {
    const bands = hitBands([node(0, 40), node(44, 4), node(52, 4)], [20, 50, 80], { above: 16, below: 20 }, 90);
    for (let i = 1; i < bands.length; i++) expect(bands[i].top).toBeGreaterThanOrEqual(bands[i - 1].bottom);
    expect(bands[0].top).toBeGreaterThanOrEqual(0);
    expect(bands.at(-1)!.bottom).toBeLessThanOrEqual(90);
  });
});
