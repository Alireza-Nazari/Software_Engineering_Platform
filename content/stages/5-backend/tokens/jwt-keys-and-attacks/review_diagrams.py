"""Author QA: render this lesson's diagrams with repository styles and Mermaid.

Run from any directory with Python 3.13 and the repository's Node dependencies.
Requires an environment that permits launching Playwright's installed Chromium.
Screenshots stay in this lesson's review-output directory for human inspection.
This checks diagrams, not the full Astro lesson page.
"""

import os
from pathlib import Path
import subprocess


def main() -> None:
    lesson = Path(__file__).resolve().parent
    root = lesson.parents[4]
    output = lesson / "review-output"
    output.mkdir(exist_ok=True)
    script = r"""
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from '@playwright/test';
import {transform} from 'sucrase';
import {scanBody} from './scripts/lib/content-lint.mjs';
import {parseMeta} from './src/lib/markdown/meta.mjs';
import matter from 'gray-matter';

const root = process.cwd();
const dir = process.env.JWT_LESSON_DIR;
const output = process.env.JWT_REVIEW_OUTPUT;
const diagrams = scanBody(matter(fs.readFileSync(path.join(dir, 'index.mdx'), 'utf8')).content)
  .fences.filter(f => f.lang === 'mermaid');
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const html = `<html data-theme="light" data-stage="5"><head>
<link rel="stylesheet" href="/src/styles/tokens.css">
<link rel="stylesheet" href="/src/styles/mdx.css">
<style>body{margin:0;padding:16px;background:var(--bg);color:var(--fg);font-family:var(--font-ui)}
main{max-width:760px;margin:auto}figure{margin:0 0 32px}h1{font-size:20px}</style>
</head><body><main><h1>JWT diagram review</h1>${diagrams.map(d => `
<figure class="figure"><div class="figure-canvas">
<div class="mermaid-diagram" data-mermaid data-state="pending">
<pre class="mermaid-source" data-mermaid-source>${escape(d.code)}</pre>
<div class="mermaid-render" data-mermaid-render></div></div></div>
<figcaption>${escape(parseMeta(d.meta).attrs.caption ?? '')}</figcaption></figure>`).join('')}
</main></body></html>`;
let script = transform(fs.readFileSync('src/scripts/mermaid.ts', 'utf8'),
  {transforms: ['typescript']}).code.replace("import('mermaid')",
  "import('/node_modules/mermaid/dist/mermaid.esm.min.mjs')");
script += '\nglobalThis.qaRender = async () => { for (const el of document.querySelectorAll("[data-mermaid]")) await render(el); };';
const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const name = new URL(route.request().url()).pathname;
    if (name === '/') return route.fulfill({contentType: 'text/html', body: html});
    const file = path.resolve(root, '.' + name);
    if (!file.startsWith(root + '/') || !fs.existsSync(file))
      return route.fulfill({status: 404, body: 'Not found'});
    await route.fulfill({contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript',
      body: fs.readFileSync(file)});
  });
  await page.goto('http://lesson.test/');
  await page.addScriptTag({type: 'module', content: script});
  await page.waitForFunction(() => typeof globalThis.qaRender === 'function');
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({width, height: 1000});
    await page.evaluate(async theme => {
      document.documentElement.dataset.theme = theme;
      await globalThis.qaRender();
    }, theme);
    const report = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      diagrams: [...document.querySelectorAll('[data-mermaid]')].map(el => el.dataset.state),
    }));
    console.log(width, theme, JSON.stringify(report));
    await page.screenshot({path: path.join(output, `diagrams-${width}-${theme}.png`), fullPage: true});
    if (report.overflow || report.diagrams.some(state => state !== 'ready'))
      throw new Error('Diagram rendering failed');
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
"""
    subprocess.run(
        ["node", "--input-type=module"],
        input=script,
        text=True,
        cwd=root,
        env={
            **os.environ,
            "JWT_LESSON_DIR": str(lesson),
            "JWT_REVIEW_OUTPUT": str(output),
            "TMPDIR": str(output),
        },
        check=True,
    )


if __name__ == "__main__":
    main()
