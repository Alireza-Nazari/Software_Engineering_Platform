/**
 * Data team end-to-end checks: notes drawer + highlight on a lesson, Knowledge Base listing,
 * mastery honesty (opening never exceeds Introduced), backup export and merge import with a
 * conflict, and the settings page at phone width without horizontal scroll.
 */
import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const LESSON = '/learn/1-python/basics/mutability-and-aliasing/';

test('lesson: mastery stays Introduced on open; notes and highlights persist', async ({ page }) => {
  await page.goto(LESSON);
  const badge = page.locator('button.mastery-badge');
  await expect(badge).toContainText('Introduced');

  // Highlight the start of the first paragraph.
  await page.evaluate(() => {
    const p = document.querySelector('#lesson-content p')!;
    const t = [...p.childNodes].find((n) => n.nodeType === 3 && (n as Text).data.trim().length > 20) as Text;
    const r = document.createRange();
    r.setStart(t, 0);
    r.setEnd(t, 20);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    p.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await page.locator('.dh-swatch[data-color="green"]').click();
  await expect(page.locator('mark.sea-hl[data-color="green"]').first()).toBeVisible();

  // Write a note.
  await page.getByRole('button', { name: /^Notes/ }).click();
  await page.getByRole('button', { name: 'New note at this section' }).click();
  await page.getByLabel('Note title').fill('E2E note');
  await page.getByLabel('Note (Markdown)').fill('Two names, **one object**.');
  await expect(page.getByRole('status').filter({ hasText: 'Saved on this device' })).toBeVisible({ timeout: 5000 });
  await page.getByRole('button', { name: 'Close notebook' }).click();

  // Survives a reload.
  await page.reload();
  await expect(page.locator('mark.sea-hl[data-color="green"]').first()).toBeVisible();
  await page.getByRole('button', { name: /^Notes/ }).click();
  await expect(page.getByRole('button', { name: /E2E note/ })).toBeVisible();

  // Knowledge Base lists it.
  await page.goto('/knowledge/');
  await expect(page.getByRole('button', { name: /E2E note/ })).toBeVisible();
  await page.getByRole('tab', { name: /Highlights/ }).click();
  await expect(page.locator('.dk-hl')).toHaveCount(1);
});

test('settings: export a backup and merge it back with a conflict', async ({ page }) => {
  await page.goto('/settings/#backup');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()]);
  const text = readFileSync((await download.path())!, 'utf8');
  const backup = JSON.parse(text);
  expect(backup.format).toBe('se-academy-backup');

  // Add a conflicting note to the backup copy and a local one.
  backup.tables.notes = [{ id: 'e2e-conflict', title: 'Conflict', body: 'from backup', tags: [], createdAt: 1, updatedAt: 2 }];
  await page.evaluate(
    () =>
      new Promise<void>((res) => {
        const r = indexedDB.open('se-academy');
        r.onsuccess = () => {
          const tx = r.result.transaction('notes', 'readwrite');
          tx.objectStore('notes').put({ id: 'e2e-conflict', title: 'Conflict', body: 'local and newer', tags: [], createdAt: 1, updatedAt: 3 });
          tx.oncomplete = () => res();
        };
      }),
  );
  const file = test.info().outputPath('backup.json');
  writeFileSync(file, JSON.stringify(backup));
  await page.locator('#ds-import-file').setInputFiles(file);
  await expect(page.getByRole('heading', { name: 'Review import' })).toBeVisible();
  const row = page.locator('.ds-conflict').first();
  await expect(row).toContainText('Conflict');
  await row.locator('label', { hasText: 'Backup' }).click();
  await expect(row.getByLabel(/^Backup/)).toBeChecked();
  await page.getByRole('button', { name: 'Merge backup' }).click();
  await expect(page.getByText(/Merged: \d+ record/)).toBeVisible();
  const body = await page.evaluate(
    () =>
      new Promise<string>((res) => {
        const r = indexedDB.open('se-academy');
        r.onsuccess = () => {
          const g = r.result.transaction('notes').objectStore('notes').get('e2e-conflict');
          g.onsuccess = () => res(g.result.body);
        };
      }),
  );
  expect(body).toBe('from backup');
});

test('settings fits a phone without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/settings/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto('/knowledge/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
