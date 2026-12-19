import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

test.describe('App shell', () => {
  test('the document never scrolls and the tab bar sits inside the viewport', async ({ page }, info) => {
    await openApp(page);
    for (const path of ['/', '/transactions', '/month', '/settings']) {
      await page.goto(path);
      await expect(page.locator('.app')).toBeVisible();
      const m = await page.evaluate(() => ({
        extra: document.scrollingElement!.scrollHeight - innerHeight,
        overflow: getComputedStyle(document.documentElement).overflowY,
        tabBottom: document.querySelector('.tabbar')?.getBoundingClientRect().bottom ?? 0,
        innerH: innerHeight,
      }));
      expect(m.extra, path).toBeLessThanOrEqual(0);
      expect(m.overflow, path).toBe('hidden');
      if (info.project.name === 'phone') expect(m.tabBottom, path).toBeLessThanOrEqual(m.innerH + 0.5);
    }
    await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content', 'black-translucent');
  });

  test('wordmark is read as one phrase and is no wider than the old 個人記帳', async ({ page }, info) => {
    await openApp(page);
    await page.goto('/');
    await expect(page.locator('.wordmark-name .vh')).toHaveText('Where My Money Went');
    await expect(page.locator('.wordmark-lines')).toHaveAttribute('aria-hidden', 'true');
    await page.evaluate(() => document.fonts.ready);
    const width = await page.locator('.wordmark-lines').evaluate((e) => e.getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(info.project.name === 'phone' ? 64.6 : 68.6);
  });

  test('the edit sheet opens inside the viewport', async ({ page }) => {
    await openApp(page);
    await page.goto('/transactions');
    await page.locator('.tx').first().click();
    const innerH = await page.evaluate(() => innerHeight);
    // Wait out the slide-up animation, then the sheet must sit fully on screen.
    await expect
      .poll(async () => {
        const box = await page.locator('dialog[open]').boundingBox();
        return box ? box.y >= 0 && box.y + box.height <= innerH + 0.5 : false;
      })
      .toBe(true);
  });
});

// iOS home-screen app whose viewport is a status bar short of the screen (WebKit bug).
const standalone = (screenHeight: number) =>
  `Object.defineProperty(navigator,'standalone',{value:true});` +
  `Object.defineProperty(window,'screen',{value:{width:390,height:${screenHeight}}});`;

test.describe('iOS home-screen app', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'phone', 'phone only'));

  test('drops the home-indicator room when the viewport is already short', async ({ page }) => {
    await openApp(page, { init: standalone(844 + 50) });
    await page.goto('/');
    await expect(page.locator('.tabbar')).toBeVisible();
    const m = await page.evaluate(() => ({
      safe: document.documentElement.style.getPropertyValue('--safe-bottom'),
      bottom: document.querySelector('.tabbar')!.getBoundingClientRect().bottom,
      innerH: innerHeight,
    }));
    expect(m.safe).toBe('0px');
    expect(m.bottom).toBeLessThanOrEqual(m.innerH + 0.5);
  });

  test('keeps the CSS inset when the viewport fills the screen', async ({ page }) => {
    await openApp(page, { init: standalone(844) });
    await page.goto('/');
    await expect(page.locator('.tabbar')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--safe-bottom'))).toBe('');
  });
});
