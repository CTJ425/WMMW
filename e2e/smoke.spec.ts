import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

// Smoke: every page opens, shows its main content and logs no errors, in both themes.
const PAGES = [
  { path: '/', ready: (p: import('@playwright/test').Page) => p.getByRole('group', { name: '數字鍵盤' }) },
  { path: '/transactions', ready: (p: import('@playwright/test').Page) => p.locator('.tx').first() },
  { path: '/month', ready: (p: import('@playwright/test').Page) => p.getByRole('region', { name: '錢從哪來、流去哪' }) },
  { path: '/month/tags/tokyo', ready: (p: import('@playwright/test').Page) => p.getByRole('region', { name: '每日明細' }) },
  { path: '/settings/tags', ready: (p: import('@playwright/test').Page) => p.getByRole('group', { name: '東京旅行' }) },
  { path: '/settings', ready: (p: import('@playwright/test').Page) => p.getByRole('heading', { name: '設定' }) },
  { path: '/settings/categories', ready: (p: import('@playwright/test').Page) => p.getByText('餐飲').first() },
  { path: '/settings/budgets', ready: (p: import('@playwright/test').Page) => p.getByRole('main') },
];

for (const theme of ['light', 'dark'] as const)
  for (const { path, ready } of PAGES)
    test(`${path} opens cleanly (${theme})`, async ({ page }) => {
      const { errors } = await openApp(page, { theme });
      await page.goto(path);
      await expect(ready(page)).toBeVisible();
      await expect(page.locator('.wordmark-name')).toContainText('Where My Money Went');
      expect(errors).toEqual([]);
    });
