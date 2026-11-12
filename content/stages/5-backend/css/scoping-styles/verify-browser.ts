// Run with Node 26 from the repository root, using its Vite and Playwright dependencies.
// Verifies the actual fenced browser examples; creates temporary files only here.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const lesson = readFileSync(join(here, 'index.mdx'), 'utf8');
const files = new Map();
for (const match of lesson.matchAll(/```\w+ title="([^"]+)"\n([\s\S]*?)\n```/g)) {
  files.set(match[1], match[2]);
}
const scratch = mkdtempSync(join(here, '.browser-check-'));
const oldTmpdir = process.env.TMPDIR;
process.env.TMPDIR = scratch;
let browser;
try {
  for (const name of ['index.html', 'Card.module.css', 'Notice.module.css']) {
    assert.ok(files.has(name), `Missing ${name} fence`);
    writeFileSync(join(scratch, name), files.get(name));
  }
  const bundle = await build({
    root: scratch,
    configFile: false,
    cacheDir: join(scratch, 'cache'),
    logLevel: 'silent',
    build: { write: false, minify: false },
  });
  const outputs = (Array.isArray(bundle) ? bundle : [bundle]).flatMap(b => {
    assert.ok('output' in b, 'Expected a completed build, not a watcher');
    return b.output;
  });
  const css = outputs.flatMap(o =>
    o.type === 'asset' && o.fileName.endsWith('.css') ? [String(o.source)] : []
  ).join('\n');
  const entry = outputs.find(o => o.type === 'chunk' && o.isEntry);
  assert.ok(entry?.type === 'chunk', 'Expected one browser entry');

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  console.log(`Browser: ${browser.version()}`);
  const page = await browser.newPage();
  await page.setContent(files.get('collision.html'));
  const collision = await page.locator('h2').evaluateAll(elements =>
    elements.map(element => getComputedStyle(element).color));
  assert.deepEqual(collision, ['rgb(128, 0, 0)', 'rgb(128, 0, 0)']);
  console.log('collision: Product=maroon, Warning=maroon');

  const html = files.get('index.html').replace(/<script type="module">[\s\S]*?<\/script>/, '');
  await page.setContent(html);
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ type: 'module', content: entry.code });
  await page.waitForFunction(() => Boolean(document.getElementById('product')?.className));
  const styles = await page.locator('h2').evaluateAll(elements =>
    elements.map(element => ({
      color: getComputedStyle(element).color,
      margin: getComputedStyle(element).marginTop,
      classes: element.className,
    })));
  assert.equal(styles[0].color, 'rgb(0, 0, 128)');
  assert.equal(styles[0].margin, '0px');
  assert.equal(styles[1].color, 'rgb(128, 0, 0)');
  assert.notEqual(styles[1].margin, '0px');
  assert.notEqual(styles[0].classes.split(' ')[0], styles[1].classes);
  console.log('modules: Product=navy, margin=0px; Warning=maroon, margin preserved');

  await page.addStyleTag({ content: 'h2 { margin: 0; }' });
  assert.equal(await page.locator('#warning').evaluate(e => getComputedStyle(e).marginTop), '0px');
  console.log('global selector: Warning margin becomes 0px');
} finally {
  if (browser) await browser.close();
  if (oldTmpdir === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = oldTmpdir;
  rmSync(scratch, { recursive: true, force: true });
}
