// Run from the repository root with Node 22.23.4+ and the installed Playwright browser.
// Reads the lesson's exact HTML fences. It creates no project files or network requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';

const source = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const pages = new Map(
  [...source.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map(match => [match[1].replace('.html', ''), match[2]]),
);
const mode = process.argv[2] ?? 'all';
const names = mode === 'all' ? [...pages.keys()] : [mode];
assert(names.every(name => pages.has(name)), 'Use minimal, keyframes, entrance, disclosure, or all.');
assert.equal(pages.size, 4, 'Expected all four laboratory pages.');

function near(actual: number, expected: number): void {
  assert(Math.abs(actual - expected) < 0.001, `Expected ${expected}, received ${actual}`);
}

async function minimal(page: Page): Promise<void> {
  const sampled = await page.evaluate(() => {
    const link = document.querySelector('a')!;
    const opacity = () => Number(getComputedStyle(link, '::after').opacity);
    const initial = opacity(); // Establish the before-change style.
    link.focus();
    opacity(); // Resolve the new style and create the transition.
    const transition = document.getAnimations()[0];
    if (!transition) throw new Error('Focus did not create the underline transition.');
    transition.pause();
    const incoming = [0, 100, 200].map(time => {
      transition.currentTime = time;
      return opacity();
    });
    transition.finish();
    opacity();
    const keyboardFocus = link.matches(':focus-visible');
    link.blur();
    opacity();
    const returning = document.getAnimations()[0];
    if (!returning) throw new Error('Blur did not create a return transition.');
    returning.pause();
    const outgoing = [0, 100, 200].map(time => {
      returning.currentTime = time;
      return opacity();
    });
    returning.finish();
    return { initial, incoming, outgoing, keyboardFocus };
  });
  near(sampled.initial, 0.4);
  assert(sampled.keyboardFocus);
  sampled.incoming.forEach((value, index) => near(value, [0.4, 0.7, 1][index]));
  sampled.outgoing.forEach((value, index) => near(value, [1, 0.7, 0.4][index]));
  console.log('minimal: entry at 0/100/200ms =', sampled.incoming.join(', '));
  console.log('minimal: exit at 0/100/200ms =', sampled.outgoing.join(', '));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('a').hover();
  const reduced = await page.locator('a').evaluate(link => ({
    duration: getComputedStyle(link, '::after').transitionDuration,
    opacity: Number(getComputedStyle(link, '::after').opacity),
  }));
  assert.equal(reduced.duration, '0s');
  near(reduced.opacity, 1);
  console.log('minimal: reduced-motion pointer feedback is immediate');
}

async function keyframes(page: Page): Promise<void> {
  const sampled = await page.evaluate(() => {
    const marker = document.querySelector('.marker')!;
    const animation = marker.getAnimations()[0];
    if (!animation) throw new Error('Missing travel animation.');
    animation.pause();
    return [0, 200, 400, 600, 800, 1200, 1600].map(time => {
      animation.currentTime = time;
      return new DOMMatrixReadOnly(getComputedStyle(marker).transform).m41;
    });
  });
  sampled.forEach((value, index) => near(value, [0, 20, 40, 20, 0, 40, 0][index]));
  console.log('keyframes: x at 0/200/400/600/800/1200/1600ms =', sampled.join(', '));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await page.locator('.marker').evaluate(marker => ({
    name: getComputedStyle(marker).animationName,
    x: new DOMMatrixReadOnly(getComputedStyle(marker).transform).m41,
  }));
  assert.equal(reduced.name, 'none');
  near(reduced.x, 0);
  console.log('keyframes: reduced-motion marker stays at 0px');
}

async function entrance(page: Page): Promise<void> {
  const sampled = await page.evaluate(() => {
    const notice = document.querySelector('.notice')!;
    const animation = notice.getAnimations()[0];
    if (!animation) throw new Error('Missing arrival animation.');
    animation.pause();
    return [100, 200, 400, 600, 700].map(time => {
      animation.currentTime = time;
      return Number(getComputedStyle(notice).opacity);
    });
  });
  near(sampled[0], 0);
  near(sampled[1], 0);
  assert(sampled[2] > 0.5 && sampled[2] < 1, 'Ease-out midpoint should exceed linear progress.');
  near(sampled[3], 1);
  near(sampled[4], 1);
  console.log('entrance: opacity at 100/200/400/600/700ms =', sampled.map(v => v.toFixed(3)).join(', '));
  await page.locator('#pause').check();
  assert.equal(await page.locator('.notice').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await page.locator('.notice').evaluate(el => ({
    name: getComputedStyle(el).animationName,
    opacity: Number(getComputedStyle(el).opacity),
  }));
  assert.equal(reduced.name, 'none');
  near(reduced.opacity, 1);
  console.log('entrance: reduced-motion message remains visible');
}

async function disclosure(page: Page): Promise<void> {
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'SUMMARY');
  await page.keyboard.press('Enter');
  assert(await page.locator('details').evaluate(el => el.hasAttribute('open')));
  const sampled = await page.locator('p').evaluate(paragraph => {
    const animation = paragraph.getAnimations()[0];
    if (!animation) throw new Error('Opening did not create the reveal animation.');
    animation.pause();
    return [0, 180].map(time => {
      animation.currentTime = time;
      return Number(getComputedStyle(paragraph).opacity);
    });
  });
  near(sampled[0], 0.5);
  near(sampled[1], 1);
  console.log('disclosure: opacity at 0/180ms =', sampled.join(', '));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('details').evaluate(el => el.hasAttribute('open')), false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.keyboard.press('Enter');
  assert(await page.locator('p').isVisible());
  assert.equal(await page.locator('p').evaluate(el => getComputedStyle(el).animationName), 'none');
  console.log('disclosure: keyboard toggle and reduced-motion content pass');
}

const checks = { minimal, keyframes, entrance, disclosure };
const browser = await chromium.launch({ headless: true });
console.log(`Chromium ${browser.version()}; Node ${process.versions.node}`);
try {
  for (const width of [390, 1440]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      for (const name of names) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'no-preference' });
        try {
          console.log(`${name}: ${width}px ${colorScheme}`);
          await page.setContent(pages.get(name)!);
          await checks[name as keyof typeof checks](page);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal page overflow');
        } finally {
          await page.close();
        }
      }
    }
  }
  console.log('All requested browser checks passed.');
} finally {
  await browser.close();
}
