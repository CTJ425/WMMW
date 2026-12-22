import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

const figure = async (l: import('@playwright/test').Locator) => Number((await l.innerText()).replace(/[^\d]/g, ''));

test.describe('標籤', () => {
  test('an entry during the trip counts in the month total and in the trip total', async ({ page }) => {
    const { db, errors } = await openApp(page);
    await page.goto('/month');
    const spent = page.getByRole('region', { name: '期間收支總覽' }).locator('.stmt-totals-fig').nth(1);
    const before = await figure(spent);

    await page.getByRole('link', { name: '記帳' }).filter({ visible: true }).click();
    await expect(page.getByRole('combobox', { name: '標籤' })).toHaveValue('tokyo');
    await page.getByRole('button', { name: '晚餐', exact: true }).click();
    const keypad = page.getByRole('group', { name: '數字鍵盤' });
    for (const k of ['5', '0', '0']) await keypad.getByRole('button', { name: k, exact: true }).click();
    await page.getByRole('button', { name: '記入 我的帳本' }).click();
    await expect(page.getByText('晚餐 500（東京旅行）')).toBeVisible();
    expect(db.writes.find(([m]) => m === 'POST')?.[1]).toMatchObject({ amount: 500, tag_id: 'tokyo' });

    await page.getByRole('link', { name: '統計' }).filter({ visible: true }).click();
    await expect.poll(() => figure(spent)).toBe(before + 500);
    const region = page.getByRole('region', { name: '標籤花費' });
    await expect(region.getByRole('row', { name: /東京旅行/ })).toContainText('1,300');
    await region.getByRole('link', { name: '東京旅行' }).click();
    // October flight 12,000 + December 800 + 500.
    await expect(page.getByRole('region', { name: '標籤合計' })).toContainText('13,300');
    expect(errors).toEqual([]);
  });

  test('entry fields stay inside the screen with a long tag name', async ({ page }) => {
    await openApp(page);
    await page.goto('/');
    await page.getByRole('combobox', { name: '標籤' }).selectOption('reno');
    const m = await page.locator('.meta-row').evaluate((row) => {
      const r = row.getBoundingClientRect();
      const kids = [...row.children].map((c) => c.getBoundingClientRect());
      return { inside: kids.every((k) => k.right <= r.right + 0.5), oneRow: new Set(kids.map((k) => k.top)).size, narrowest: Math.min(...kids.slice(1).map((k) => k.width)) };
    });
    expect(m.inside).toBe(true);
    expect(m.oneRow).toBe(1);
    expect(m.narrowest).toBeGreaterThan(90);
    // A four-character name is readable in full.
    await page.getByRole('combobox', { name: '標籤' }).selectOption('tokyo');
    const room = await page.locator('.tag-field select').evaluate((e) => e.clientWidth - 4 * parseFloat(getComputedStyle(e).fontSize));
    expect(room).toBeGreaterThanOrEqual(0);
  });

  test('明細 filters by tag; pages do not scroll sideways', async ({ page }) => {
    await openApp(page);
    await page.goto('/transactions');
    await page.getByRole('combobox', { name: '標籤篩選' }).selectOption('tokyo');
    await expect(page.locator('.tx')).toHaveCount(1);
    for (const path of ['/transactions', '/month/tags/tokyo', '/settings/tags']) {
      await page.goto(path);
      await expect(page.getByText('東京旅行').filter({ visible: true }).first()).toBeVisible();
      expect(await page.locator('.main').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    }
  });
});
