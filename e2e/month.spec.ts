import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

test.describe('統計', () => {
  test('Sankey drills into a group by tap and keyboard, and goes back', async ({ page }) => {
    const { errors } = await openApp(page);
    await page.goto('/month');
    const region = page.getByRole('region', { name: '錢從哪來、流去哪' });
    await expect(region.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeVisible();
    await expect(region.getByText('點右側的群組，看它的分類')).toBeVisible();

    await region.getByRole('button', { name: '看「餐飲」的分類' }).click();
    await expect(region.getByRole('img', { name: /^「餐飲」的分類：/ })).toHaveAccessibleName(/早餐|午餐|晚餐|咖啡/);
    await region.getByRole('button', { name: '← 全部' }).click();
    await expect(region.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeVisible();

    await region.getByRole('button', { name: '看「娛樂」的分類' }).focus();
    await page.keyboard.press('Enter');
    await expect(region.getByRole('img', { name: /^「娛樂」的分類：/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a drill-down does not carry over to another period', async ({ page }) => {
    await openApp(page);
    await page.goto('/month');
    const region = page.getByRole('region', { name: '錢從哪來、流去哪' });
    await region.getByRole('button', { name: '看「餐飲」的分類' }).click();
    await page.getByRole('button', { name: '上個月' }).click();
    await expect(region.getByRole('img', { name: /^錢從哪來、流去哪：/ })).toBeVisible();
  });

  test('year view draws the waterfall', async ({ page }) => {
    await openApp(page);
    await page.goto('/month');
    await page.getByRole('button', { name: '年', exact: true }).click();
    await expect(page.getByRole('region', { name: '結餘怎麼累積' }).getByRole('img')).toHaveAccessibleName(/^收支瀑布圖：1 月 .*12 月 .*全年 /);
  });
});
