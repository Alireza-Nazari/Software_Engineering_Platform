// Author QA, not a lesson example. Run from the repository root with Node 26.8.1
// and the repository's installed Playwright and Chromium browser.
// This checks Mermaid rendering only. Complete the golden-lesson browser review
// on the actual lesson route before changing status from draft to complete.
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const lessonDir = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(lessonDir, 'index.mdx'), 'utf8');
const diagrams = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)]
  .map((match) => match[1]);
if (diagrams.length !== 4) throw new Error('Expected four lesson diagrams');

// Browser profiles and artifacts stay within this lesson's allowed directory.
const scratch = mkdtempSync(join(lessonDir, '.diagram-check-'));
process.env.TMPDIR = scratch;
let browser;
try {
  browser = await chromium.launch({ headless: true, downloadsPath: scratch });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><main id="diagrams"></main>');
  await page.addScriptTag({ path: resolve('node_modules/mermaid/dist/mermaid.min.js') });
  for (const theme of ['default', 'dark']) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const rendered = await page.evaluate(async ({ diagrams, theme }) => {
        const renderer = (window as unknown as {
          mermaid: {
            initialize(config: object): void;
            parse(code: string): Promise<unknown>;
            render(id: string, code: string): Promise<{ svg: string }>;
          };
        }).mermaid;
        renderer.initialize({ startOnLoad: false, theme, securityLevel: 'strict' });
        const root = document.querySelector('#diagrams');
        if (!root) throw new Error('Diagram container is missing');
        root.replaceChildren();
        for (const [index, code] of diagrams.entries()) {
          await renderer.parse(code);
          const { svg } = await renderer.render(`lesson-diagram-${index}`, code);
          const figure = document.createElement('figure');
          figure.innerHTML = svg;
          root.append(figure);
        }
        return root.querySelectorAll('svg').length;
      }, { diagrams, theme });
      if (rendered !== diagrams.length) throw new Error('A diagram did not render');
      console.log(`${rendered} diagrams rendered: ${width}px, ${theme} theme`);
    }
  }
} finally {
  try {
    if (browser) await browser.close();
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
