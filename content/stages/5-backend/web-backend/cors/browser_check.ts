/** Run from the repository root while cors_lab.py is running. */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });
try {
  console.log(`Chromium ${browser.version()}`);
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8000');
  const rejected = 'Fetch rejected; inspect Network and server logs.';
  const cases = [
    ['get', '200 {"message":"hello"} request-id=demo-001'],
    ['blocked', rejected],
    ['post', '200 {"message":"posted"} request-id=demo-001'],
    ['reject', rejected],
    ['public', '200 {"message":"hello"} request-id=null'],
    ['credentials', rejected],
    ['error', '403 {"error":"demo denial"} request-id=demo-001'],
  ];
  for (const [id, expected] of cases) {
    await page.locator(`#${id}`).click();
    await page.waitForFunction(() => {
      const text = document.querySelector('#result')?.textContent;
      return text !== 'Ready' && text !== 'Waiting';
    });
    const actual = await page.locator('#result').innerText();
    assert.equal(actual, expected, id);
    console.log(`${id}: ${actual}`);
  }
  console.log('7 browser cases passed');
} finally {
  await browser.close();
}
