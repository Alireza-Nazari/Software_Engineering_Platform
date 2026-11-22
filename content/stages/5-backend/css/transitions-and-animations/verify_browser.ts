// Run from the repository root with Node 22.23.4+ and the installed Playwright browser.
// Reads the lesson's exact HTML fences. No output files are created.
// `lesson <URL>` checks the rendered academy page; other modes need no server.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, expect, type Page } from '@playwright/test';
import { parse } from 'yaml';

const source = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const pages = new Map(
  [...source.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map(match => [match[1].replace('.html', ''), match[2]]),
);
const mode = process.argv[2] ?? 'all';
const names = mode === 'all' ? [...pages.keys(), 'diagrams', 'exercises', 'variants'] : [mode];
assert(names.every(name => pages.has(name) || ['diagrams', 'exercises', 'variants', 'lesson'].includes(name)),
  'Use dimmer, minimal, keyframes, entrance, disclosure, diagrams, exercises, variants, lesson <URL>, or all.');
assert.equal(pages.size, 5, 'Expected the intuitive example and four laboratory pages.');
const diagramSources = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map(match => match[1]);
assert.equal(diagramSources.length, 3, 'Expected all three Mermaid diagrams.');

function near(actual: number, expected: number): void {
  assert(Math.abs(actual - expected) < 0.001, `Expected ${expected}, received ${actual}`);
}

async function dimmer(page: Page): Promise<void> {
  // Use an actual keyboard event so :focus-visible follows the learner's path.
  await page.keyboard.press('Tab');
  assert(await page.locator('button').evaluate(button => button.matches(':focus-visible')));
  const incoming = await page.locator('.cue').evaluate(cue => {
    getComputedStyle(cue).opacity;
    const effect = cue.getAnimations()[0];
    if (!effect) throw new Error('Keyboard focus did not create a cue transition.');
    effect.pause();
    return [0, 100, 200].map(time => {
      effect.currentTime = time;
      return Number(getComputedStyle(cue).opacity);
    });
  });
  incoming.forEach((value, index) => near(value, [0.4, 0.7, 1][index]));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  near(await page.locator('.cue').evaluate(cue => Number(getComputedStyle(cue).opacity)), 1);
  assert.equal(await page.locator('.cue').evaluate(cue => cue.getAnimations().length), 0);
  console.log('dimmer: keyboard opacity at 0/100/200ms =', incoming.join(', '));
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
    const pause = document.querySelector<HTMLInputElement>('#pause')!;
    pause.checked = true;
    getComputedStyle(marker).animationPlayState; // Resolve the checkbox selector.
    if (animation.playState !== 'paused') throw new Error('Checkbox did not pause the marker.');
    const positions = [0, 200, 400, 600, 800, 1200, 1600].map(time => {
      animation.currentTime = time;
      return new DOMMatrixReadOnly(getComputedStyle(marker).transform).m41;
    });
    animation.currentTime = 200;
    pause.checked = false;
    getComputedStyle(marker).animationPlayState;
    if (marker.getAnimations()[0]?.playState !== 'running') throw new Error('Checkbox did not resume the marker.');
    return { positions, resumedAt: Number(animation.currentTime) };
  });
  sampled.positions.forEach((value, index) => near(value, [0, 20, 40, 20, 0, 40, 0][index]));
  near(sampled.resumedAt, 200);
  console.log('keyframes: x at 0/200/400/600/800/1200/1600ms =', sampled.positions.join(', '));
  console.log('keyframes: checkbox pauses and resumes without resetting progress');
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

async function diagrams(page: Page): Promise<void> {
  await page.setContent('<!doctype html><html lang="en"><title>Lesson diagrams</title><body></body></html>');
  await page.addScriptTag({ path: fileURLToPath(new URL('./mermaid.min.js', import.meta.resolve('mermaid'))) });
  for (const [index, code] of diagramSources.entries()) {
    await page.evaluate(async ({ index, code }) => {
      const mermaid = (window as unknown as { mermaid: typeof import('mermaid').default }).mermaid;
      mermaid.initialize({
        startOnLoad: false,
        theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'default',
      });
      const { svg } = await mermaid.render(`lesson-diagram-${index}`, code);
      document.body.innerHTML = svg;
    }, { index, code });
    assert.equal(await page.locator('svg').count(), 1);
    assert(await page.locator('svg .node').count() > 0, 'Diagram must contain rendered nodes.');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Diagram page overflow');
    console.log(`diagrams: Mermaid ${index + 1} rendered`);
  }
}

// CSS exercise strings use a deliberately simple Python wrapper; extract that exact CSS.
async function exercises(page: Page): Promise<void> {
  const data = parse(readFileSync(new URL('./exercises.yaml', import.meta.url), 'utf8')) as {
    exercises: { id: string; starter?: string; solution?: string }[];
  };
  for (const exercise of data.exercises.filter(item => item.solution)) {
    for (const variant of ['solution', 'starter'] as const) {
      const css = exercise[variant]?.match(/css = """\n([\s\S]*?)\n"""/)?.[1];
      assert(css, `Missing CSS in ${exercise.id} ${variant}`);
      const fixture = exercise.id === 'repair-return-trip' ? 'dimmer' : 'entrance';
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setContent(pages.get(fixture)!.replace(/<style>[\s\S]*?<\/style>/,
        `<style>:root { color-scheme: light dark; }\n${css}</style>`));
      let passed = false;
      if (fixture === 'dimmer') {
        const result = await page.evaluate(() => {
          const cue = document.querySelector('.cue')!;
          const button = document.querySelector('button')!;
          const base = getComputedStyle(cue).transitionDuration;
          button.focus();
          getComputedStyle(cue).opacity;
          const effect = cue.getAnimations()[0];
          if (!effect) return { base, midpoint: -1, returning: -1 };
          effect.pause(); effect.currentTime = 100;
          const midpoint = Number(getComputedStyle(cue).opacity);
          effect.finish(); getComputedStyle(cue).opacity;
          button.blur(); getComputedStyle(cue).opacity;
          const outgoing = cue.getAnimations()[0];
          if (!outgoing) return { base, midpoint, returning: -1 };
          outgoing.pause(); outgoing.currentTime = 100;
          return { base, midpoint, returning: Number(getComputedStyle(cue).opacity) };
        });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const duration = await page.locator('.cue').evaluate(cue => getComputedStyle(cue).transitionDuration);
        passed = result.base === '0.2s' && Math.abs(result.midpoint - 0.7) < 0.001
          && Math.abs(result.returning - 0.7) < 0.001 && duration === '0s';
      } else {
        const values = await page.locator('.notice').evaluate(notice => {
          const effect = notice.getAnimations()[0];
          if (!effect) return [];
          effect.pause();
          return [100, 400, 700].map(time => {
            effect.currentTime = time;
            return Number(getComputedStyle(notice).opacity);
          });
        });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const reduced = await page.locator('.notice').evaluate(notice => Number(getComputedStyle(notice).opacity));
        passed = values.length === 3 && values.every((v, i) => Math.abs(v - [0, 0.5, 1][i]) < 0.001)
          && reduced === 1;
      }
      assert.equal(passed, variant === 'solution', `${exercise.id}: ${variant} behavioral result`);
      console.log(`exercises: ${exercise.id} ${variant} ${passed ? 'passed' : 'failed as intended'}`);
    }
  }
}

async function variants(page: Page): Promise<void> {
  await page.setContent(pages.get('minimal')!);
  const reversal = await page.evaluate(() => {
    const link = document.querySelector('a')!;
    const opacity = () => Number(getComputedStyle(link, '::after').opacity);
    opacity(); link.focus(); opacity();
    const entry = document.getAnimations()[0];
    entry.pause(); entry.currentTime = 100;
    const before = opacity();
    link.blur(); opacity();
    const exit = document.getAnimations()[0];
    exit.pause(); exit.currentTime = 50;
    return { before, duration: exit.effect!.getComputedTiming().activeDuration, midway: opacity() };
  });
  near(reversal.before, 0.7); near(Number(reversal.duration), 100); near(reversal.midway, 0.55);

  // Reproduce the deliberately buggy hover-only declaration and verify the snap.
  const buggy = pages.get('minimal')!
    .replace('transition: opacity var(--duration-feedback) linear;', '')
    .replace('{ opacity: 1; }', '{ opacity: 1; transition: opacity var(--duration-feedback) linear; }');
  await page.setContent(buggy);
  const snap = await page.evaluate(() => {
    const link = document.querySelector('a')!;
    const opacity = () => Number(getComputedStyle(link, '::after').opacity);
    opacity(); link.focus(); opacity();
    document.getAnimations()[0].finish(); opacity();
    link.blur();
    return { opacity: opacity(), effects: document.getAnimations().length };
  });
  near(snap.opacity, 0.4); assert.equal(snap.effects, 0);

  // Use the actual entrance page to distinguish all four fill modes and removal.
  await page.setContent(pages.get('entrance')!);
  for (const fill of ['none', 'backwards', 'forwards', 'both']) {
    const values = await page.locator('.notice').evaluate((notice, mode) => {
      (notice as HTMLElement).style.animationFillMode = mode;
      getComputedStyle(notice).opacity;
      const effect = notice.getAnimations()[0];
      effect.pause();
      const result = [100, 700].map(time => {
        effect.currentTime = time;
        return Number(getComputedStyle(notice).opacity);
      });
      effect.currentTime = 0;
      return result;
    }, fill);
    near(values[0], ['backwards', 'both'].includes(fill) ? 0 : 1);
    near(values[1], 1);
  }
  const base = await page.locator('.notice').evaluate(notice => {
    (notice as HTMLElement).style.animation = 'none';
    return Number(getComputedStyle(notice).opacity);
  });
  near(base, 1);

  // The direction callout uses a one-way route, unlike the lab's out-and-back route.
  await page.setContent(pages.get('keyframes')!
    .replace('50% { transform: translateX(40px); }', '')
    .replace('100% { transform: translateX(0); }', '100% { transform: translateX(40px); }'));
  const ending = await page.locator('.marker').evaluate(marker => {
    const style = (marker as HTMLElement).style;
    style.animationDirection = 'alternate';
    style.animationFillMode = 'forwards';
    getComputedStyle(marker).transform;
    const effect = marker.getAnimations()[0];
    effect.pause(); effect.currentTime = 1600;
    return new DOMMatrixReadOnly(getComputedStyle(marker).transform).m41;
  });
  near(ending, 0);
  console.log('variants: reversal, buggy return, fill modes, removal, and alternate endpoint pass');
}

async function lesson(page: Page): Promise<void> {
  const url = process.argv[3];
  assert(url, 'Supply the locally served lesson URL after lesson.');
  await page.goto(url);
  await page.evaluate(() => {
    document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    window.dispatchEvent(new Event('sea:prefs-change'));
  });
  const stepper = page.locator('[data-stepper]');
  await expect(stepper).toHaveAttribute('data-enhanced', 'true');
  for (let step = 1; step <= 3; step++) {
    await expect(stepper.locator('[data-stepper-count]')).toHaveText(`Step ${step} of 3`);
    await expect(stepper.locator('[data-step]:not([data-hidden])')).toBeVisible();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Stepper overflow');
    if (step < 3) await stepper.getByRole('button', { name: 'Next', exact: true }).click();
  }
  for (const diagram of await page.locator('[data-mermaid]').all()) {
    await diagram.scrollIntoViewIfNeeded();
    await expect(diagram.locator('svg')).toBeVisible();
  }
  const cell = page.locator('.runnable[data-lang="python"]').first();
  await cell.getByRole('button', { name: /Run Python code/ }).click();
  await expect(cell.getByText('Matches expected', { exact: true })).toBeVisible({ timeout: 60_000 });
  console.log('lesson: all steps, rendered diagrams, Python output, and page width pass');
}

const checks = { dimmer, minimal, keyframes, entrance, disclosure, diagrams, exercises, variants, lesson };
const browser = await chromium.launch({ headless: true });
console.log(`Chromium ${browser.version()}; Node ${process.versions.node}`);
try {
  for (const width of [390, 1440]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      for (const name of names) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'no-preference' });
        try {
          console.log(`${name}: ${width}px ${colorScheme}`);
          if (pages.has(name)) await page.setContent(pages.get(name)!);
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
