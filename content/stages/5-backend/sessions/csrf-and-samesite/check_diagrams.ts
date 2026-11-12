// Run with Node 22+ from a checkout with the repository's Playwright browser installed.
// This checks Mermaid rendering, not the full lesson page or browser cookie behavior.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const lessonDir = path.dirname(fileURLToPath(import.meta.url));
const reviewDir = path.join(lessonDir, '.diagram-review');
fs.mkdirSync(reviewDir, { recursive: true });
// Keep Playwright profiles, temporary artifacts and screenshots inside this lesson.
process.env.TMPDIR = reviewDir;
const source = fs.readFileSync(path.join(lessonDir, 'index.mdx'), 'utf8');
const diagrams = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map((m) => m[1]);
assert.equal(diagrams.length, 4);
const mermaidDir = path.dirname(fileURLToPath(import.meta.resolve('mermaid')));
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    for (const theme of ['default', 'dark']) {
      await page.setContent('<!doctype html><html><body><main style="max-width:700px;margin:auto"></main></body></html>');
      await page.addScriptTag({ path: path.join(mermaidDir, 'mermaid.min.js') });
      const count = await page.evaluate(async ({ diagrams, theme }) => {
        const api = (window as any).mermaid;
        api.initialize({ startOnLoad: false, theme, securityLevel: 'strict' });
        document.body.style.background = theme === 'dark' ? '#1f2020' : '#ffffff';
        const main = document.querySelector('main')!;
        for (let i = 0; i < diagrams.length; i++) {
          await api.parse(diagrams[i]);
          const { svg } = await api.render(`diagram${i}`, diagrams[i]);
          const figure = document.createElement('figure');
          figure.style.margin = '24px 0';
          figure.style.overflowX = 'auto';
          figure.innerHTML = svg;
          main.append(figure);
        }
        return main.querySelectorAll('svg').length;
      }, { diagrams, theme });
      assert.equal(count, diagrams.length);
      await page.screenshot({ path: path.join(reviewDir, `${width}-${theme}.png`), fullPage: true });
      console.log(`${width}px ${theme}: ${count} diagrams rendered`);
    }
    await page.close();
  }
  console.log('Inspect screenshots in .diagram-review for label legibility.');
} finally {
  await browser.close();
}
