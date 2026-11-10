/**
 * Runners end-to-end: Python cells run offline from the self-hosted runtime, errors are
 * explained, input() works, and the playground runs Python (files, tests, stdin, Stop), SQL
 * and TypeScript. Run against the production build (playwright.config.ts starts a preview).
 */
import { expect, test, type Page } from '@playwright/test';

const LESSON = '/learn/1-python/basics/mutability-and-aliasing/';

/** Aborts every request that leaves the site's origin and records it. */
async function blockOtherOrigins(page: Page, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const external: string[] = [];
  await page.context().route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    external.push(url);
    return route.abort();
  });
  return external;
}

test.describe('runnable cells', () => {
  test('a Python cell runs offline from the self-hosted runtime', async ({ page, baseURL, context }) => {
    test.setTimeout(120_000);
    const external = await blockOtherOrigins(page, baseURL!);
    const runtimeRequests: string[] = [];
    page.on('request', (r) => r.url().includes('/runtimes/') && runtimeRequests.push(r.url()));
    await page.goto(LESSON);
    const cell = page.locator('.rc').first();
    await cell.scrollIntoViewIfNeeded();
    await cell.getByRole('button', { name: /^Run Python code/ }).click();
    await expect(cell.getByText('Matches expected')).toBeVisible({ timeout: 90_000 });
    await expect(cell.locator('.rc-output .rc-out')).toContainText('[9] [1, 2, 3, 4]');
    expect(runtimeRequests.some((u) => u.includes('/runtimes/pyodide/pyodide.asm.wasm'))).toBe(true);
    expect(external).toEqual([]);

    // With the network switched off entirely, the warm runtime keeps running cells.
    await context.setOffline(true);
    const second = page.locator('.rc').nth(1);
    await second.scrollIntoViewIfNeeded();
    await second.getByRole('button', { name: /^Run Python code/ }).click();
    await expect(second.getByText('Matches expected')).toBeVisible({ timeout: 30_000 });
    await context.setOffline(false);
  });

  test('an edited cell explains its error and marks the line', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(LESSON);
    const cell = page.locator('.rc').first();
    await cell.scrollIntoViewIfNeeded();
    await cell.getByRole('button', { name: /Edit/ }).click();
    const editor = cell.getByRole('textbox', { name: /Python code/ });
    await editor.fill('items = [1, 2]\nprint(itmes)\n');
    await editor.press('ControlOrMeta+Enter');
    await expect(cell.locator('.rc-out [data-stream="stderr"]')).toContainText("NameError: name 'itmes' is not defined", { timeout: 90_000 });
    await expect(cell.locator('.rc-hint')).toContainText('The name "itmes" does not exist');
    await expect(cell.locator('.ed-line[data-error]')).toHaveAttribute('data-n', '2');
    // Expected output belongs to the original code: no match badge for edited code.
    await expect(cell.getByText('Matches expected')).toHaveCount(0);
    await cell.getByRole('button', { name: 'Reset code' }).click();
    await expect(editor).toHaveValue(/a = \[1, 2, 3\]/);
  });

  test('a cell links to the playground with its code', async ({ page }) => {
    await page.goto(LESSON);
    const link = page.locator('.rc').first().getByRole('link', { name: 'Open in the playground' });
    await link.click();
    await expect(page).toHaveURL(/\/playground\/$/);
    await expect(page.getByRole('status').filter({ hasText: 'Opened two_names.py from the lesson' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: /Python code, two_names\.py/ })).toHaveValue(/b = a/);
  });
});

test.describe('playground', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/playground/');
    await page.waitForSelector('[data-playground-ready]');
  });

  async function openExample(page: Page, title: string) {
    await page.locator('.pg-examples').evaluate((el) => ((el as HTMLDetailsElement).open = true));
    await page.getByRole('button', { name: new RegExp(`^${title}`) }).click();
  }

  test('runs a program that reads input() and remembers the file', async ({ page }) => {
    test.setTimeout(120_000);
    await openExample(page, 'Reading input');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    const answer = page.getByPlaceholder('Type a line and press Enter');
    await expect(page.locator('.rc-input-label')).toContainText('What is your name?', { timeout: 90_000 });
    await answer.fill('Ada');
    await answer.press('Enter');
    await expect(page.locator('.rc-input-label')).toContainText('How old are you?');
    await answer.fill('ten');
    await answer.press('Enter');
    await expect(page.locator('.rc-out')).toContainText("'ten' is not a whole number");
    await answer.fill('36');
    await answer.press('Enter');
    await expect(page.locator('.rc-out')).toContainText('Ada, in ten years you will be 46.');
    await expect(page.locator('.rc-out [data-stream="stdin"]').first()).toHaveText('Ada\n');

    // Saved locally: the project is still there after a reload.
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForSelector('[data-playground-ready]');
    await expect(page.locator('#pg-project')).toHaveValue('Reading input');
  });

  test('runs test_* functions and reports failures with values', async ({ page }) => {
    test.setTimeout(120_000);
    await openExample(page, 'Tests with test_\\* functions');
    const editor = page.getByRole('textbox', { name: /Python code, stats\.py/ });
    await editor.fill((await editor.inputValue()).replace('== 2.5', '== 3'));
    await page.getByRole('button', { name: 'Run tests', exact: true }).click();
    const panel = page.locator('#pg-panel-tests');
    await expect(panel.getByText(/1 failed, 3 passed/)).toBeVisible({ timeout: 90_000 });
    await expect(panel.locator('.rc-test[data-passed="false"] .rc-test-msg')).toContainText('assert mean([1, 2, 3, 4]) == 3');
    await expect(panel.locator('.rc-test[data-passed="false"] .rc-test-msg')).toContainText('where mean([1, 2, 3, 4]) = 2.5');
  });

  test('imports a second file of the project', async ({ page }) => {
    test.setTimeout(120_000);
    await openExample(page, 'A project with modules');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.rc-out')).toContainText('Rectangle(width=2, height=3)', { timeout: 90_000 });
  });

  test('Stop ends an infinite loop and the next run works', async ({ page }) => {
    test.setTimeout(120_000);
    await openExample(page, 'Hello, Python');
    const editor = page.getByRole('textbox', { name: /Python code, main\.py/ });
    await editor.fill('print("start")\nwhile True:\n    pass\n');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.rc-out [data-stream="stdout"]')).toHaveText('start\n', { timeout: 90_000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.locator('.pg-run-status')).toHaveText('Stopped');
    await editor.fill('print(6 * 7)\n');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.rc-out')).toHaveText('42\n', { timeout: 90_000 });
  });

  test('runs SQL against a seed database and TypeScript', async ({ page }) => {
    test.setTimeout(120_000);
    await openExample(page, 'SQL: the shop database');
    await expect(page.locator('#pg-seed')).toHaveValue('shop');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    const table = page.locator('.rc-table');
    await expect(table.locator('thead th')).toHaveText(['name', 'orders', 'spent'], { timeout: 30_000 });
    await expect(table.locator('tbody tr')).toHaveCount(8);

    await openExample(page, 'TypeScript basics');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.rc-out')).toContainText("Open tasks: [ 'Do the exercises', 'Review flashcards' ]", { timeout: 30_000 });
    await expect(page.locator('.rc-out')).toContainText('1 of 3 done');
  });

  test('downloads the project as a zip', async ({ page }) => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download project as .zip' }).click();
    const d = await download;
    expect(d.suggestedFilename()).toMatch(/\.zip$/);
  });
});

test.describe('cross-origin isolated mode', () => {
  test('input() blocks interactively and Stop interrupts in place', async ({ page }) => {
    test.setTimeout(120_000);
    // Simulate a host that sends COOP/COEP (a server or service worker can add them): this
    // enables SharedArrayBuffer, so the runtime uses blocking input and the interrupt buffer.
    await page.context().route('**/*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' } });
    });
    await page.goto('/playground/');
    await page.waitForSelector('[data-playground-ready]');
    expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
    await page.locator('.pg-examples').evaluate((el) => ((el as HTMLDetailsElement).open = true));
    await page.getByRole('button', { name: /^Hello, Python/ }).click();
    const editor = page.getByRole('textbox', { name: /Python code, main\.py/ });
    await editor.fill('name = input("Name: ")\nprint("hi", name)\nwhile True:\n    pass\n');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    const answer = page.getByPlaceholder('Type a line and press Enter');
    await expect(answer).toBeVisible({ timeout: 90_000 });
    await answer.fill('Ada');
    await answer.press('Enter');
    await expect(page.locator('.rc-out')).toContainText('hi Ada');
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.locator('.pg-run-status')).toHaveText('Stopped');
    // Interrupted in place: Python reports KeyboardInterrupt and no restart was needed.
    await expect(page.locator('.rc-out')).toContainText('KeyboardInterrupt');
    await expect(page.locator('.rc-out')).not.toContainText('restarted');
  });
});
