"""Run the lesson's browser checks using the repository's installed Node packages.

Usage from the repository root:
    python3 content/stages/5-backend/css/tailwind/verify_browser.py all

Reads examples directly from index.mdx, compiles in memory, and prints real browser
console output. It creates no project files. Playwright manages its browser profile.
The compiler and scanner are the installed @tailwindcss/node and @tailwindcss/oxide.
"""

import argparse
from pathlib import Path
import subprocess


NODE_CHECKS = r"""
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import { chromium } from '@playwright/test';

const mode = process.argv[2];
const source = readFileSync(process.argv[3], 'utf8');
const blocks = [...source.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```/gm)]
  .map((m) => ({ lang: m[1], meta: m[2], code: m[3] }));
const cssBlocks = blocks.filter((b) => b.lang === 'css');
const htmlBlocks = blocks.filter((b) => b.lang === 'html');
const consoleBlocks = blocks.filter((b) => b.lang === 'javascript');
const badge = blocks.find((b) => b.lang === 'python' && b.meta.includes('title="badge.py"'));

async function stylesheet(css, html) {
  const compiler = await compile(css, { base: process.cwd(), onDependency() {} });
  // This in-memory check supplies exactly the two files registered in the lab.
  const scanner = new Scanner({});
  const candidates = scanner.scanFiles([
    { content: html, extension: 'html' },
    { content: badge.code, extension: 'py' },
  ]);
  return compiler.build(candidates);
}

const browser = await chromium.launch({ headless: true });
console.error(`Browser: ${browser.version()}`);
try {
  async function pageFor(htmlIndex, cssIndex, width, colorScheme) {
    const html = htmlBlocks[htmlIndex].code;
    const css = await stylesheet(cssBlocks[cssIndex].code, html);
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme });
    page.on('console', (message) => {
      if (message.type() === 'log') console.log(message.text());
    });
    await page.setContent(html.replace(/<link[^>]*rel="stylesheet"[^>]*>/g, ''));
    await page.addStyleTag({ content: css });
    return page;
  }

  if (mode === 'minimal' || mode === 'all') {
    const page = await pageFor(0, 0, 390, 'light');
    await page.evaluate(consoleBlocks[0].code);
    assert.equal(await page.locator('#receipt').evaluate((el) => getComputedStyle(el).paddingTop), '16px');
    assert.equal(await page.locator('#receipt').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(29, 78, 216)');
    await page.close();
  }

  if (mode === 'responsive' || mode === 'all') {
    for (const width of [390, 640, 900]) {
      const page = await pageFor(1, 0, width, 'light');
      await page.evaluate(consoleBlocks[1].code);
      assert.equal(await page.locator('#card').evaluate((el) => getComputedStyle(el).flexDirection), width < 640 ? 'column' : 'row');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      await page.keyboard.press('Tab');
      assert.equal(await page.locator('#receipt').evaluate((el) => el.matches(':focus-visible')), true);
      assert.equal(await page.locator('#receipt').evaluate((el) => getComputedStyle(el).outlineWidth), '2px');
      await page.locator('#receipt').hover();
      assert.equal(await page.locator('#receipt').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(30, 64, 175)');
      await page.close();
    }
  }

  if (mode === 'theme' || mode === 'all') {
    for (const scheme of ['light', 'dark']) {
      for (const width of [390, 1440]) {
        const page = await pageFor(1, 1, width, scheme);
        if (width === 390) await page.evaluate(consoleBlocks[2].code);
        const colors = await page.evaluate(() => {
          const style = getComputedStyle(document.body);
          return [style.backgroundColor, style.color];
        });
        assert.deepEqual(colors, scheme === 'light'
          ? ['rgb(255, 255, 255)', 'rgb(15, 23, 42)']
          : ['rgb(15, 23, 42)', 'rgb(248, 250, 252)']);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('#receipt').evaluate((el) => el.matches(':focus-visible')), true);
        await page.close();
      }
    }
  }
  console.error(`PASS: ${mode}`);
} finally {
  await browser.close();
}
"""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("minimal", "responsive", "theme", "all"))
    args = parser.parse_args()
    lesson = Path(__file__).resolve().parent
    repository = lesson.parents[4]
    result = subprocess.run(
        ["node", "--input-type=module", "-", args.mode, str(lesson / "index.mdx")],
        input=NODE_CHECKS,
        text=True,
        cwd=repository,
        check=False,
    )
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
