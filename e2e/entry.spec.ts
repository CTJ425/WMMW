import { expect, test } from '@playwright/test';
import { openApp } from './mockSupabase';

test.describe('記帳', () => {
  test('saves a pending expression with its note, confirms, and undoes', async ({ page }) => {
    const { db, errors } = await openApp(page);
    await page.goto('/');
    const keypad = page.getByRole('group', { name: '數字鍵盤' });
    const save = page.getByRole('button', { name: '記入 我的帳本' });

    await expect(keypad.getByRole('button', { name: '=' })).toHaveCount(0);
    await expect(keypad.locator('button').last()).toHaveAccessibleName('記入 我的帳本');
    await expect(save).toBeDisabled();

    await page.getByRole('button', { name: '午餐', exact: true }).click();
    for (const k of ['1', '2', '0', '+', '8']) await keypad.getByRole('button', { name: k, exact: true }).click();
    await page.getByLabel('備註').fill('e2e 測試');
    await expect(save).toBeEnabled();
    await save.click();

    await expect(page.getByText('已記入我的帳本：午餐 128')).toBeVisible();
    const posted = db.writes.find(([m]) => m === 'POST')?.[1];
    expect(posted).toMatchObject({ amount: 128, note: 'e2e 測試', category_id: 'L1gb1', ledger_id: 'L1' });
    await expect(page.getByLabel('備註')).toHaveValue('');

    await page.getByRole('button', { name: '復原' }).click();
    await expect(page.getByText('已復原')).toBeVisible();
    expect(db.writes.some(([m, id]) => m === 'DELETE' && typeof posted === 'object' && id === posted.id)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('the confirmation leaves every control free for the next entry', async ({ page }) => {
    const { db } = await openApp(page);
    await page.goto('/');
    const keypad = page.getByRole('group', { name: '數字鍵盤' });
    const save = page.getByRole('button', { name: '記入 我的帳本' });
    const enter = async (category: string, keys: string[]) => {
      // Short timeouts: a control under the confirmation would only be clickable once it leaves.
      await page.getByRole('button', { name: category, exact: true }).click({ timeout: 1000 });
      for (const k of keys) await keypad.getByRole('button', { name: k, exact: true }).click({ timeout: 1000 });
      await save.click({ timeout: 1000 });
    };
    await enter('午餐', ['1', '0', '0']);
    await expect(page.getByText(/^已記入我的帳本：午餐 100/)).toBeVisible();

    // Nothing in the entry form, the app bar or the tab bar sits under it.
    const covered = await page.evaluate(() => {
      const toast = document.querySelector('.toast')!.getBoundingClientRect();
      return [...document.querySelectorAll('.entry button, .entry input, .topbar button, .tabbar a')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < toast.right && r.right > toast.left && r.top < toast.bottom && r.bottom > toast.top;
        })
        .map((e) => e.textContent);
    });
    expect(covered).toEqual([]);

    await enter('晚餐', ['2', '0', '0']);
    await expect(page.getByText(/^已記入我的帳本：晚餐 200/)).toBeVisible();
    expect(db.writes.filter(([m]) => m === 'POST')).toHaveLength(2);
  });

  test('phone: fields are 16px, keys 42px, categories scroll without moving the tab bar', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone layout');
    await openApp(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: '午餐', exact: true })).toBeVisible();
    const m = await page.evaluate(async () => {
      const sizes = [...document.querySelectorAll('input, select, textarea')].map((e) => getComputedStyle(e).fontSize);
      const key = document.querySelector('.keypad button')!.getBoundingClientRect().height;
      const cats = document.querySelector('.cat-scroll') as HTMLElement;
      const tab = () => document.querySelector('.tabbar')!.getBoundingClientRect().top;
      const before = tab();
      cats.scrollTop = cats.scrollHeight;
      await new Promise((r) => setTimeout(r, 50));
      return { sizes, key, scrolled: cats.scrollTop, moved: tab() - before, overscroll: getComputedStyle(cats).overscrollBehaviorY };
    });
    expect(m.sizes.every((s) => s === '16px')).toBe(true);
    expect(m.key).toBeCloseTo(42, 0);
    expect(m.scrolled).toBeGreaterThan(0);
    expect(m.moved).toBe(0);
    expect(m.overscroll).toBe('contain');
  });
});
