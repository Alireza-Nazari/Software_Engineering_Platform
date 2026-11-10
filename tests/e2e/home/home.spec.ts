import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.describe('home: dashboard', () => {
  test('a new learner sees "Start here" and start recommendations', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Your software engineering academy' })).toBeVisible();
    await expect(page.locator('.home-continue').getByText('Start here')).toBeVisible();
    await expect(page.locator('.home-rec').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Stage progress' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a returning learner sees "Continue where you left off"', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => !!document.querySelector('.home-rec'));
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open('se-academy');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const t = Date.now();
      const tx = db.transaction('progress', 'readwrite');
      tx.objectStore('progress').put({
        lessonId: 's1/basics/mutability-and-aliasing', firstOpenedAt: t, lastOpenedAt: t, timeOnTaskMs: 0, maxScroll: 0,
        sectionsSeen: [], checklist: {}, level: 'learning', levelComputedAt: t, updatedAt: t,
      });
      await new Promise((res) => (tx.oncomplete = res));
      db.close();
    });
    await page.reload();
    await expect(page.getByText('Continue where you left off')).toBeVisible();
    await expect(page.locator('.home-continue-title')).toHaveText('References, mutability and aliasing');
  });
});

test.describe('home: curriculum explorer', () => {
  test('filters by status and search, and syncs the URL', async ({ page }) => {
    const plan = JSON.parse(readFileSync('coverage/plan.json', 'utf8')) as { lessons: unknown[] };
    const total = plan.lessons.length;
    await page.goto('/curriculum/');
    await page.locator('[data-cx-f="status"]').selectOption('complete');
    await expect(page.locator('[data-cx-count]')).toContainText(`of ${total} lessons`);
    await expect(page).toHaveURL(/status=complete/);
    await expect(page.locator('[data-cx-lesson]:not([data-cx-hidden])').first()).toBeVisible();
    await page.locator('[data-cx-q]').fill('zzzz-no-such-lesson');
    await expect(page.locator('[data-cx-empty]')).toBeVisible();
    await page.locator('[data-cx-empty] [data-cx-reset]').click();
    await expect(page.locator('[data-cx-count]')).toHaveText(new RegExp(`^${total} lessons`));
  });
});

test.describe('home: other pages', () => {
  test('stage, module, cheat sheet, projects and coverage render', async ({ page }) => {
    for (const path of ['/learn/1-python/', '/learn/1-python/basics/', '/cheatsheets/', '/cheatsheets/1-python/basics/', '/projects/', '/projects/capstone-s1/', '/coverage/']) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator('h1').first(), path).toBeVisible();
    }
  });

  test('a milestone toggle is saved locally', async ({ page }) => {
    await page.goto('/projects/stage-0/');
    const box = page.locator('.pj-milestone input').first();
    await expect(box).toBeEnabled();
    await box.check();
    await page.reload();
    await expect(page.locator('.pj-milestone input').first()).toBeChecked();
  });
});
