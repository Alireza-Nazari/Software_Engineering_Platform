import { expect, test } from '@playwright/test';
import { ROUTES } from '../../../src/config/nav';

test.describe('app shell', () => {
  test('every navigation route renders with a heading and no console errors', async ({ page }) => {
    test.setTimeout(120_000); // visits every route; pages are heavy on a loaded machine
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const r of ROUTES) {
      const res = await page.goto(r.path);
      expect(res?.status(), r.path).toBe(200);
      await expect(page.locator('h1').first(), r.path).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('theme switch persists across navigation without a flash', async ({ page, isMobile }) => {
    await page.goto('/');
    await page.locator('[data-theme-trigger]').click();
    await page.locator('[data-theme-value="dark"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto(isMobile ? '/curriculum/' : '/design/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('a planned lesson without MDX shows the "Not yet written" page', async ({ page }) => {
    await page.goto('/learn/9-practice/team-git-workflow/feature-branches-and-pull-requests/');
    await expect(page.locator('.lesson-header .badge', { hasText: 'Not yet written' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What this lesson will cover' })).toBeVisible();
    await expect(page.locator('.syllabus-id').first()).toHaveText('S9-M01-I001');
  });

  test('mobile drawer opens and closes with Escape', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'drawer is a mobile pattern');
    await page.goto('/learn/1-python/');
    await page.locator('[data-sidebar-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-drawer', 'open');
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).not.toHaveAttribute('data-drawer', 'open');
  });

  test('Cmd/Ctrl-K opens the palette and navigates', async ({ page }) => {
    await page.goto('/');
    // Islands hydrate on idle; wait until the search island is live.
    await page.waitForSelector('astro-island:has(.search-trigger):not([ssr])');
    await page.keyboard.press('ControlOrMeta+k');
    const input = page.getByRole('combobox');
    await expect(input).toBeFocused();
    await input.fill('glossary');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/glossary\/$/);
  });
});
