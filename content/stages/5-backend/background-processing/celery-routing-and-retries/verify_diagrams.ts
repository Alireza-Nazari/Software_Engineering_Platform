/** Run outside the macOS process sandbox to render the lesson's diagrams.
 * Uses the repository's Playwright installation. Screenshots are saved locally
 * under .diagram-review for author inspection; this does not preview the full site.
 */
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const folder = dirname(fileURLToPath(import.meta.url));
const output = join(folder, '.diagram-review');
const scratch = join(output, 'tmp');
await mkdir(scratch, { recursive: true });
process.env.TMPDIR = scratch;
const source = await readFile(join(folder, 'index.mdx'), 'utf8');
const diagrams = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map(m => m[1]);
const mermaidBundle = fileURLToPath(import.meta.resolve('mermaid/dist/mermaid.min.js'));
const browser = await chromium.launch({ headless: true });
try {
  for (const theme of ['default', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      await page.setContent(`<style>
        body { margin: 16px; background: ${theme === 'dark' ? '#181818' : '#fff'}; }
        figure { margin: 0 auto 24px; max-width: 800px; }
        svg { max-width: 100%; height: auto; }
      </style><main></main>`);
      await page.addScriptTag({ path: mermaidBundle });
      await page.evaluate(async ({ diagrams, theme }) => {
        const mermaid = (window as any).mermaid;
        mermaid.initialize({ startOnLoad: false, theme });
        for (let i = 0; i < diagrams.length; i++) {
          const { svg } = await mermaid.render(`diagram${i}`, diagrams[i]);
          const figure = document.createElement('figure');
          figure.innerHTML = svg;
          document.querySelector('main')!.append(figure);
        }
      }, { diagrams, theme });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) throw new Error(`Page overflow at ${width}px, ${theme}`);
      await page.screenshot({ path: join(output, `${theme}-${width}.png`), fullPage: true });
      await page.close();
    }
  }
  console.log(`Rendered ${diagrams.length} diagrams at 390px and 1440px in light and dark themes.`);
  console.log('Inspect screenshots in .diagram-review; full-site layout review is separate.');
} finally {
  await browser.close();
  await rm(scratch, { recursive: true, force: true });
}
