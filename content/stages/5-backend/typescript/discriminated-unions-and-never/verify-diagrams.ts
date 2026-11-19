// Run from the repository root with:
// node content/stages/5-backend/typescript/discriminated-unions-and-never/verify-diagrams.ts
// Requires the installed Google Chrome browser. No server or network is needed.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type BrowserContext } from '@playwright/test';

const directory = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(directory, 'index.mdx'), 'utf8');
const diagrams = [...source.matchAll(/^```mermaid[^\n]*\n([\s\S]*?)^```/gm)].map(match => match[1]);
const scratch = mkdtempSync(join(directory, '.diagram-review-'));
let context: BrowserContext | undefined;
try {
  context = await chromium.launchPersistentContext(scratch, { channel: 'chrome', headless: true, timeout: 10_000 });
  const page = await context.newPage();
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('mermaid/dist/mermaid.js')) });
  for (const [index, code] of diagrams.entries()) {
    const rendered = await page.evaluate(async ({ index, code }) => {
      const engine = (globalThis as unknown as { mermaid: typeof import('mermaid').default }).mermaid;
      engine.initialize({ startOnLoad: false });
      const { svg } = await engine.render('diagram-' + index, code);
      return svg.startsWith('<svg') && svg.includes('</svg>');
    }, { index, code });
    assert.ok(rendered, `Diagram ${index + 1} did not render an SVG.`);
    console.log(`Diagram ${index + 1} rendered.`);
  }
} finally {
  await context?.close();
  rmSync(scratch, { recursive: true, force: true });
}
