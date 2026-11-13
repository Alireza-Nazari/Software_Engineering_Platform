// Run from an SE Academy checkout, which provides js-yaml, sucrase and Playwright.
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { load } from 'js-yaml';
import { transform } from 'sucrase';

const directory = fileURLToPath(new URL('.', import.meta.url));
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const exercises = load(read('exercises.yaml')).exercises;
function run(source) {
  const output = [];
  vm.runInNewContext(transform(source, { transforms: ['typescript'] }).code,
    { console: { log: (...args) => output.push(args.join(' ')) } }, { timeout: 2000 });
  return output.join('\n');
}

// A learner can save their edited function in a .ts file and run its tests.
if (process.argv[2] === '--exercise') {
  const exercise = exercises.find(e => e.id === process.argv[3] && e.tests);
  if (!exercise || !process.argv[4]) throw new Error('Usage: --exercise EXERCISE_ID ANSWER.ts');
  run(readFileSync(process.argv[4], 'utf8') + '\n' + exercise.tests);
  console.log(`${exercise.id}: submitted answer passes`);
} else {
  const mdx = read('index.mdx');
  const cells = [...mdx.matchAll(/```ts run[^\n]*\n([\s\S]*?)```\s*```output\n([\s\S]*?)```/g)];
  assert.equal(cells.length, 1, 'Expected one runnable TypeScript cell with output');
  for (const match of cells) {
    assert.equal(run(match[1]), match[2].trimEnd());
    console.log('Runnable cell: output matches');
  }
  const examples = [...mdx.matchAll(/```tsx title="([^"]+)"\n([\s\S]*?)```/g)];
  assert.equal(examples.length, 3, 'Expected three complete TSX examples');
  for (const [, filename, source] of examples) {
    assert.equal(source.trimEnd(), readFileSync(directory + filename, 'utf8').trimEnd(),
      `${filename}: printed example differs from the executed file`);
    console.log(`${filename}: printed source matches executed file`);
  }
  const starterFailures = {
    'repair-forwarding': 'Callback was lost',
    'implement-dialog-state': 'Open changed plan',
  };
  for (const exercise of exercises.filter(e => e.tests)) {
    run(exercise.solution + '\n' + exercise.tests);
    assert.ok(starterFailures[exercise.id], 'Record the intended starter failure');
    assert.throws(() => run(exercise.starter + '\n' + exercise.tests),
      error => error.name === 'Error' && error.message === starterFailures[exercise.id]);
    console.log(`${exercise.id}: solution passes; starter fails`);
  }
  for (const question of load(read('quiz.yaml')).questions.filter(q => q.type === 'output')) {
    assert.equal(run(question.code), question.options.find(o => o.correct).text);
    console.log(`${question.id}: quiz output matches`);
  }
  const { build } = await import('esbuild');
  const bundle = await build({
    entryPoints: [directory + 'main.tsx'], bundle: true, write: false,
    tsconfig: directory + 'tsconfig.json',
    jsx: 'automatic', platform: 'browser', logLevel: 'silent',
  });
  console.log('React laboratory: browser bundle compiles');

  for (const component of ['RadixDemo', 'MuiDemo']) {
    const source = `import React from "react";
      import {renderToStaticMarkup} from "react-dom/server";
      import {${component}} from "./${component}";
      module.exports = renderToStaticMarkup(<${component}/>);`;
    const rendered = await build({
      stdin: { contents: source, loader: 'tsx', resolveDir: directory },
      tsconfig: directory + 'tsconfig.json',
      write: false, bundle: true, platform: 'node', format: 'cjs',
      jsx: 'automatic', logLevel: 'silent',
    });
    const module = { exports: {} };
    vm.runInNewContext(rendered.outputFiles[0].text, {
      require: createRequire(import.meta.url), module, console, process,
      TextEncoder, TextDecoder, Buffer, setTimeout, clearTimeout, queueMicrotask,
    });
    assert.ok(module.exports.includes('role="status">No change'));
    assert.ok(module.exports.includes('Change plan'));
    console.log(`${component}: initial React server render verified`);
  }

  if (process.argv.includes('--browser')) {
    const { chromium } = await import('@playwright/test');
    mkdirSync(directory + '../.verify/tmp', { recursive: true });
    const context = await chromium.launchPersistentContext(directory + '../.verify/browser', {
      headless: true,
      env: { ...process.env, TMPDIR: directory + '../.verify/tmp' },
    });
    try {
      const page = context.pages()[0];
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const html = readFileSync(directory + 'index.html', 'utf8').replace('<script src="./bundle.js"></script>', '');
      for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        for (const name of ['Radix example', 'MUI example']) {
          await page.goto('about:blank');
          await page.setContent(html);
          await page.addScriptTag({ content: bundle.outputFiles[0].text });
          const section = page.getByRole('region', { name });
          const trigger = section.getByRole('button', { name: 'Change plan' });
          const dialog = page.getByRole('dialog', { name: 'Use the team plan?' });
          assert.equal(await section.getByRole('status').innerText(), 'No change');
          await trigger.focus();
          await page.keyboard.press('Enter');
          await dialog.waitFor();
          await page.waitForFunction(() => document.activeElement?.textContent === 'Cancel');
          for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
            await page.keyboard.press(key);
            assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)), 'Focus escaped');
          }
          await page.getByRole('button', { name: 'Cancel', exact: true }).click();
          await dialog.waitFor({ state: 'hidden' });
          assert.equal(await section.getByRole('status').innerText(), 'No change');
          await trigger.click();
          await page.getByRole('button', { name: 'Confirm', exact: true }).click();
          await dialog.waitFor({ state: 'hidden' });
          assert.equal(await section.getByRole('status').innerText(), 'Team plan selected');
          await trigger.click();
          await dialog.waitFor();
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
          await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Change plan');
          assert.ok(await trigger.evaluate(el => el === document.activeElement));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          console.log(`${name}: ${width}px ${colorScheme}: naming, focus, Cancel, Confirm, Escape PASS`);
        }
      }
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
}
