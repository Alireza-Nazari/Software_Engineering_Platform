// Run from the repository root with Node 22.23.4+ and the installed Playwright package.
// This checks real native forms. Every browser request is fulfilled locally.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';

const source = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const documents = new Map<string, string>();
for (const match of source.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)) {
  documents.set(match[1], match[2]);
}
const selected = process.argv[2] ?? 'all';
const modes = ['search', 'registration', 'validation', 'upload'];
assert(selected === 'all' || modes.includes(selected), 'Choose all, search, registration, validation, or upload.');

type Submission = { method: string; path: string; contentType: string; body: string; query: string };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
console.log(`Chrome ${browser.version()}`);

async function fixture(name: string): Promise<{ page: Page; requests: Submission[] }> {
  const html = documents.get(`${name}.html`);
  assert(html, `Missing complete ${name}.html example`);
  const page = await browser.newPage();
  const requests: Submission[] = [];
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/example') {
      await route.fulfill({ contentType: 'text/html', body: html });
    } else {
      if (request.isNavigationRequest()) {
        requests.push({
          method: request.method(), path: url.pathname, query: url.search.slice(1),
          contentType: request.headers()['content-type'] ?? '', body: request.postData() ?? '',
        });
      }
      await route.fulfill({ contentType: 'text/plain', body: 'Local inspection only; nothing was saved.' });
    }
  });
  await page.goto('https://lesson.test/example');
  return { page, requests };
}

async function submit(page: Page, button: string, path: string): Promise<void> {
  await Promise.all([
    page.waitForURL((url) => url.pathname === path),
    page.getByRole('button', { name: button, exact: true }).click(),
  ]);
}

try {
  for (const mode of modes.filter((name) => selected === 'all' || name === selected)) {
    const { page, requests } = await fixture(mode);
    try {
      if (mode === 'search') {
        await page.getByLabel('Search books', { exact: true }).fill('quiet room');
        await page.locator('label').click();
        assert.equal(await page.locator('#book-query').evaluate((element) => element === document.activeElement), true);
        await submit(page, 'Search', '/search');
        assert.equal(requests.length, 1);
        assert.equal(requests[0].method, 'GET');
        assert.equal(requests[0].query, 'q=quiet+room');
        console.log(`search: ${requests[0].method} ${requests[0].path}?${requests[0].query}`);
      }
      if (mode === 'registration') {
        const expected = [
          ['email', 'sam@example.com'], ['attendance', 'online'],
          ['topic', 'python'], ['topic', 'html'], ['session', 'evening'],
          ['note', 'Step-free access'], ['event', 'W7'], ['intent', 'register'],
        ];
        const entries = await page.locator('form').evaluate((element) => {
          const form = element as HTMLFormElement;
          const button = form.querySelector('button') as HTMLButtonElement;
          return Array.from(new FormData(form, button).entries());
        });
        assert.deepEqual(entries, expected);
        await submit(page, 'Register', '/registrations');
        assert.equal(requests.length, 1);
        assert.equal(requests[0].method, 'POST');
        assert(requests[0].contentType.startsWith('application/x-www-form-urlencoded'));
        assert.deepEqual(Array.from(new URLSearchParams(requests[0].body).entries()), expected);
        console.log(`registration: ${requests[0].method} ${requests[0].path}`);
        console.log(requests[0].body);
      }
      if (mode === 'validation') {
        const cases = [
          { email: '', seats: '', reason: 'required values missing' },
          { email: 'not-an-email', seats: '2', reason: 'email syntax' },
          { email: 'sam@example.com', seats: '5', reason: 'maximum exceeded' },
          { email: 'sam@example.com', seats: '1.5', reason: 'step mismatch' },
        ];
        for (const example of cases) {
          await page.getByLabel('Email (required)', { exact: true }).fill(example.email);
          await page.getByLabel('Seats (required, 1 to 4 whole seats)', { exact: true }).fill(example.seats);
          assert.equal(await page.locator('form').evaluate((element) => (element as HTMLFormElement).checkValidity()), false);
          await page.getByRole('button', { name: 'Reserve', exact: true }).click();
          assert.equal(requests.length, 0);
          assert.equal(new URL(page.url()).pathname, '/example');
          console.log(`validation: blocked (${example.reason}); requests=${requests.length}`);
        }
        await page.getByLabel('Email (required)', { exact: true }).fill('sam@example.com');
        await page.getByLabel('Seats (required, 1 to 4 whole seats)', { exact: true }).fill('2');
        await submit(page, 'Reserve', '/registrations');
        assert.equal(requests.length, 1);
        assert.equal(requests[0].method, 'POST');
        assert.deepEqual(Array.from(new URLSearchParams(requests[0].body).entries()), [['email', 'sam@example.com'], ['seats', '2']]);
        console.log(`validation: accepted by browser; ${requests[0].body}`);
      }
      if (mode === 'upload') {
        await page.getByLabel('Document title (required)', { exact: true }).fill('HTML notes');
        const bytes = '%PDF-1.7\nlesson-fixture\n%%EOF\n';
        // Synthetic bytes test transport only; this is not a PDF content-validation test.
        await page.getByLabel('PDF handout (required)', { exact: true }).setInputFiles({
          name: 'handout.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes),
        });
        await submit(page, 'Upload handout', '/documents');
        assert.equal(requests.length, 1);
        const request = requests[0];
        assert.equal(request.method, 'POST');
        assert(request.contentType.startsWith('multipart/form-data; boundary='));
        assert(request.body.includes('name="title"\r\n\r\nHTML notes'));
        assert(request.body.includes('name="handout"; filename="handout.pdf"'));
        assert(request.body.includes(bytes));
        console.log(`upload: ${request.method} ${request.path}`);
        console.log('multipart/form-data; boundary value varies');
        console.log('title=HTML notes; file=handout.pdf; file bytes preserved');
      }
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
