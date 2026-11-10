#!/usr/bin/env node
// Generates the PWA icons in public/pwa/ from one geometric mark (the favicon's three
// ascending bars: "zero to hero"). SVGs are written directly; PNGs are rasterized with
// Playwright's Chromium (or installed Chrome: E2E_CHANNEL=chrome). Run after changing the mark:
//   node offline/tools/make-icons.mjs
// Colors are the design tokens --primary (#14161b) and --bg (#fbfbfc). Owner: offline.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'public', 'pwa');
const INK = '#14161b';
const PAPER = '#fbfbfc';

/**
 * @param {{ maskable?: boolean }} o  maskable: full-bleed square, mark inside the 80% safe zone
 */
function svg({ maskable = false } = {}) {
  // Mark geometry on a 24-unit grid (same as public/favicon.svg).
  const bars = `
    <rect x="6" y="14.5" width="3" height="4" rx="1" fill="${PAPER}" opacity="0.55"/>
    <rect x="10.5" y="10.5" width="3" height="8" rx="1" fill="${PAPER}" opacity="0.8"/>
    <rect x="15" y="5.5" width="3" height="13" rx="1" fill="${PAPER}"/>`;
  if (maskable) {
    // Scale the 24-unit mark (15x, about 70% of the tile) around the center of the full-bleed tile.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${INK}"/><g transform="translate(76 76) scale(15)">${bars}</g></svg>\n`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="0.5" y="0.5" width="23" height="23" rx="6" fill="${INK}"/>${bars}</svg>\n`;
}

const TARGETS = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'maskable-512.png', size: 512, maskable: true },
  { file: 'maskable-192.png', size: 192, maskable: true },
  // iOS draws its own rounded corners: full-bleed like maskable.
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
];

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'icon.svg'), svg());
writeFileSync(join(OUT, 'maskable.svg'), svg({ maskable: true }));

const { chromium } = await import('@playwright/test');
const browser = await chromium.launch(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of TARGETS) {
  await page.setViewportSize({ width: t.size, height: t.size });
  const body = svg({ maskable: t.maskable }).replace('<svg ', `<svg width="${t.size}" height="${t.size}" style="display:block" `);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${body}</body></html>`);
  await page.screenshot({ path: join(OUT, t.file), omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } });
  console.log(`make-icons: public/pwa/${t.file}`);
}
await browser.close();
