import { expect, test } from '@playwright/test';

// Discover: Cmd-K palette (Pagefind + quick links + glossary), /search/, /glossary/, /graph/,
// /resources/. Runs against the production build (Pagefind index present).

test.describe('command palette', () => {
  test('opens with the keyboard, finds a lesson by title and full text, and navigates', async ({ page, isMobile }) => {
    await page.goto('/');
    if (isMobile) await page.getByRole('button', { name: /Search and commands/ }).click();
    else await page.keyboard.press('ControlOrMeta+k');
    const input = page.getByRole('combobox', { name: 'Search lessons, glossary and commands' });
    await expect(input).toBeFocused();
    await expect(page.getByRole('option', { name: /Dashboard/ })).toBeVisible();

    await input.fill('aliasing');
    const listbox = page.getByRole('listbox', { name: 'Results' });
    await expect(listbox.getByRole('option', { name: /References, mutability and aliasing.*1\.01\.15/ }).first()).toBeVisible();
    // Full-text results from Pagefind arrive asynchronously.
    await expect(page.locator('.palette-option[data-has-excerpt]').first()).toBeVisible({ timeout: 10_000 });

    await input.press('Enter');
    await expect(page).toHaveURL(/\/learn\/1-python\/basics\/mutability-and-aliasing\/$/);
  });

  test('">" lists commands and Escape closes', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard flow covered on desktop');
    await page.goto('/glossary/');
    await page.keyboard.press('ControlOrMeta+k');
    const input = page.getByRole('combobox', { name: 'Search lessons, glossary and commands' });
    await input.fill('>theme');
    await expect(page.getByRole('option', { name: /Use dark theme/ })).toBeVisible();
    await input.press('Escape');
    await expect(input).toBeHidden();
  });
});

test('search page shows Pagefind results for ?q=', async ({ page }) => {
  await page.goto('/search/?q=mutable');
  await expect(page.locator('.sp-result').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.sp-result-title').first()).toContainText(/References, mutability and aliasing|Glossary/);
  await page.getByRole('button', { name: /^Glossary/ }).click();
  await expect(page).toHaveURL(/kind=glossary/);
});

test('glossary filters terms and links to the defining lesson', async ({ page }) => {
  await page.goto('/glossary/');
  await expect(page.locator('#alias')).toBeVisible();
  await page.getByLabel('Filter terms').fill('rebinding');
  await expect(page.locator('[data-gl-entry]:not([hidden])')).toHaveCount(2); // rebinding + mutation (see also)
  await expect(page.locator('[data-gl-count]')).toContainText('of 9 terms');
  await page.getByLabel('Filter terms').fill('zzzz');
  await expect(page.getByText('No terms match')).toBeVisible();
});

test('resources filter by cost', async ({ page }) => {
  await page.goto('/resources/?cost=paid');
  await expect(page.locator('[data-rs-item]:not([hidden])')).toHaveCount(1);
  await expect(page.locator('[data-rs-item]:not([hidden])')).toContainText('Fluent Python');
});

test('knowledge graph loads, selects from search and shows the learning path', async ({ page }) => {
  await page.goto('/graph/');
  await expect(page.locator('.kg-canvas-wrap[data-state="ready"]')).toBeVisible({ timeout: 10_000 });
  const search = page.getByRole('combobox', { name: 'Find a lesson in the graph' });
  await search.fill('mutability and aliasing');
  await search.press('Enter');
  await expect(page).toHaveURL(/#lesson=s1\/basics\/mutability-and-aliasing/);
  const panel = page.getByRole('complementary', { name: /Details: References, mutability and aliasing/ });
  await expect(panel.getByRole('heading', { name: 'References, mutability and aliasing' })).toBeVisible();
  await expect(panel.getByRole('link', { name: /Open lesson/ })).toHaveAttribute('href', /mutability-and-aliasing\/$/);
  // Prerequisite buttons move the selection.
  await panel.getByRole('button', { name: /Names, binding and references/ }).first().click();
  await expect(page).toHaveURL(/#lesson=s1\/basics\/names-and-binding/);
});
