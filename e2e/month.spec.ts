import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

test.describe('統計', () => {
  for (const width of [0, 320]) {
    test(`Sankey lists every category readably${width ? ` at ${width}px` : ''}`, async ({ page }, info) => {
      test.skip(width > 0 && info.project.name !== 'phone', 'narrow phone');
      const { errors } = await openApp(page);
      if (width) await page.setViewportSize({ width, height: 640 });
      await page.goto('/month');
      const region = page.getByRole('region', { name: '錢從哪來、流去哪' });
      await expect(region.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeVisible();
      const rows = region.locator('.sk-row');
      for (const name of ['餐飲', '早餐', '午餐', '晚餐', '咖啡', '捷運', '結餘'])
        await expect(rows.getByText(name, { exact: true })).toBeVisible();

      const m = await region.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const rs = [...el.querySelectorAll('.sk-row')].map((r) => r.getBoundingClientRect());
        return {
          overlap: rs.some((r, i) => i > 0 && r.top < rs[i - 1].bottom - 0.5),
          outside: rs.some((r) => r.right > box.right || r.bottom > box.bottom),
          cut: [...el.querySelectorAll('.sk-row-value')].some((v) => v.scrollWidth > v.clientWidth + 1),
          names: [...el.querySelectorAll('.sk-row-name')].filter((v) => v.scrollWidth > v.clientWidth + 1).map((v) => v.textContent),
          sideways: el.scrollWidth > el.clientWidth,
        };
      });
      expect(m).toEqual({ overlap: false, outside: false, cut: false, names: [], sideways: false });
      expect(errors).toEqual([]);
    });
  }

  test('year view draws the waterfall', async ({ page }) => {
    await openApp(page);
    await page.goto('/month');
    await page.getByRole('button', { name: '年', exact: true }).click();
    await expect(page.getByRole('region', { name: '結餘怎麼累積' }).getByRole('img')).toHaveAccessibleName(/^收支瀑布圖：1 月 .*12 月 .*全年 /);
  });
});
