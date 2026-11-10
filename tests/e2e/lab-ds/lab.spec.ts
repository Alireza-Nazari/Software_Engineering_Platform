import { expect, test } from '@playwright/test';

const IDS = ['stepper', 'big-o', 'binary', 'hash-table', 'dynamic-array', 'linked-list', 'stack-queue', 'bst', 'heap', 'trie', 'union-find', 'graph', 'sorting', 'binary-search'];

test.describe('Visual Lab', () => {
  test('gallery filters by category and text, and syncs the URL', async ({ page }) => {
    await page.goto('/lab/');
    await expect(page.getByRole('heading', { level: 1, name: 'Visual Lab' })).toBeVisible();
    const cards = page.locator('[data-lab-card]:visible');
    expect(await cards.count()).toBeGreaterThanOrEqual(14);
    await page.getByRole('button', { name: /^Algorithms/ }).click();
    await expect(page).toHaveURL(/category=algorithms/);
    await expect(page.locator('[data-lab-card][data-category="data-structures"]').first()).toBeHidden();
    await page.getByRole('button', { name: /^All/ }).click();
    await page.getByLabel('Search explorers').fill('dijkstra');
    await expect(cards).toHaveCount(1);
    await page.getByLabel('Search explorers').fill('zzzz');
    await expect(page.getByText('No explorer matches')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    expect(await cards.count()).toBeGreaterThanOrEqual(14);
  });

  test('every lab-ds explorer hydrates without errors and fits the viewport', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const id of IDS) {
      await page.goto(`/lab/${id}/`);
      await expect(page.locator('.lab').first(), id).toBeVisible();
      await expect(page.getByRole('group', { name: 'Step controls' }), id).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, id).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
  });

  test('keyboard: insert into the BST with Enter and step back with the arrow keys', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/lab/bst/');
    const key = page.getByLabel('Key', { exact: true });
    await key.fill('45');
    await key.press('Enter');
    await expect(page.locator('.lab-narration')).toContainText('45');
    await page.getByRole('button', { name: 'Last step' }).click();
    await expect(page.locator('.lab-narration')).toContainText('attach 45');
    await page.getByRole('button', { name: 'Previous step' }).focus();
    await page.keyboard.press('Home');
    await expect(page.locator('.lab-step-count')).toContainText('Step 1 of');
  });
});
