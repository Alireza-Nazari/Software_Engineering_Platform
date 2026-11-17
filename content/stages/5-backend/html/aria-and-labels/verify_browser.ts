// Run from the repository root with Node 26 and the repository's Playwright dependency.
// Uses a temporary Chrome profile inside this lesson; no server or API key is required.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium, expect } from '@playwright/test';
import YAML from 'yaml';

const lessonDir = dirname(fileURLToPath(import.meta.url));
const mdx = readFileSync(join(lessonDir, 'index.mdx'), 'utf8');
const examples = new Map(
  [...mdx.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map((match) => [match[1], match[2]]),
);
const scratch = mkdtempSync(join(lessonDir, '.browser-'));
const previousTmp = process.env.TMPDIR;
process.env.TMPDIR = scratch;

let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch({
    channel: 'chrome', headless: true, artifactsDir: scratch, timeout: 15000,
  });
  console.log(`Chrome ${browser.version()}`);
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.abort());
  const cdp = await page.context().newCDPSession(page);

  async function load(name: string): Promise<void> {
    const html = examples.get(name);
    assert.ok(html, `Missing HTML example: ${name}`);
    await page.setContent(html);
  }

  async function checkAX(role: string, name: string, description?: string): Promise<void> {
    // Check Chrome's actual accessibility tree, not just DOM text or CSS selectors.
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const matches = nodes.filter((node) => !node.ignored
      && node.role?.value === role && node.name?.value === name);
    assert.equal(matches.length, 1, `Expected one ${role} named ${name}`);
    if (description !== undefined) {
      assert.equal(matches[0].description?.value ?? '', description);
    }
    console.log(JSON.stringify({ role, name, ...(description === undefined ? {} : { description }) }));
  }

  await load('hello.html');
  await checkAX('button', 'Save profile');

  await load('roles.html');
  await checkAX('button', 'Save profile');
  await checkAX('button', 'Export profile');
  await checkAX('checkbox', 'Send receipts');
  await page.getByRole('button', { name: 'Save profile', exact: true }).focus();
  await page.keyboard.press('Tab');
  const checkbox = page.getByRole('checkbox', { name: 'Send receipts' });
  await expect(checkbox).toBeFocused();
  await expect(checkbox).toBeChecked();
  await page.keyboard.press('Space');
  await expect(checkbox).not.toBeChecked();
  console.log('roles.html: Tab skips the div; Space toggles the native checkbox');

  await load('field.html');
  await checkAX('textbox', 'Email', 'Use your work address.');
  await page.locator('label').click();
  await expect(page.locator('#email')).toBeFocused();
  console.log('field.html: label click focuses email');

  await load('landmarks.html');
  await checkAX('navigation', 'Project');
  await checkAX('navigation', 'Account');
  await checkAX('button', 'Close preview');

  const python = /```python run title="file_actions.py"\n([\s\S]*?)\n```/.exec(mdx)?.[1];
  assert.ok(python, 'Missing Python rendering example');
  const rendered = spawnSync('python3', ['-I', '-B', '-c', python], { encoding: 'utf8' });
  assert.equal(rendered.status, 0, rendered.stderr);
  await page.setContent(rendered.stdout);
  await checkAX('button', 'Remove budget.csv');
  await checkAX('button', 'Remove notes.txt');

  await load('broken.html');
  await checkAX('textbox', 'Account', '');
  await page.locator('#email').evaluate((element) => {
    element.removeAttribute('aria-label');
    element.setAttribute('aria-describedby', 'email-help');
  });
  await checkAX('textbox', 'Email', 'Use your work address.');
  await page.locator('label').click();
  await expect(page.locator('#email')).toBeFocused();
  console.log('broken.html: name and description repaired; label click works');

  const quiz = YAML.parse(readFileSync(join(lessonDir, 'quiz.yaml'), 'utf8'));
  const question = quiz.questions.find((item: { id: string }) => item.id === 'naming-precedence');
  assert.ok(question?.code);
  await page.setContent(question.code);
  await checkAX('button', 'Remove report.txt');

  const exercises = YAML.parse(readFileSync(join(lessonDir, 'exercises.yaml'), 'utf8'));
  const reading = exercises.exercises.find((item: { id: string }) => item.id === 'trace-reference-order');
  const readingHTML = /```html\n([\s\S]*?)\n```/.exec(reading.prompt)?.[1];
  assert.ok(readingHTML);
  await page.setContent(readingHTML);
  await checkAX('button', 'Remove draft.txt', 'You can restore the file later.');

  // Also inspect the markup from both exercise solutions in a real browser.
  for (const id of ['repair-two-labels', 'render-file-action']) {
    const exercise = exercises.exercises.find((item: { id: string }) => item.id === id);
    const invocation = id === 'repair-two-labels'
      ? '\nprint(contact_fields())'
      : '\nprint(render_action(17, "budget.csv") + render_action(28, "notes.txt"))';
    const result = spawnSync('python3', ['-I', '-B', '-c', exercise.solution + invocation], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    await page.setContent(result.stdout);
    if (id === 'repair-two-labels') {
      await checkAX('textbox', 'Work email');
      await checkAX('textbox', 'Recovery email');
    } else {
      await checkAX('button', 'Remove budget.csv');
      await checkAX('button', 'Remove notes.txt');
    }
  }
  console.log('All browser checks passed.');
} finally {
  await browser?.close();
  if (previousTmp === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = previousTmp;
  rmSync(scratch, { recursive: true, force: true });
}
