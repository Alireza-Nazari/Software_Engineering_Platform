"""Check the lesson's actual HTML in local Chrome through repository Playwright.

Run from any directory with Python 3.13 and Node on PATH. Dependencies must already
be installed in the repository. Pass an HTML fence title to check just that case.
No downloads, external page requests, or repository writes are needed; temporary
browser files stay inside this lesson and are removed when the command exits.
"""

from pathlib import Path
import os
import subprocess
import sys
import tempfile


SCRIPT = r"""
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';

const lesson = process.env.CSS_LESSON_DIR;
const selected = process.env.CSS_LESSON_CASE;
const mdx = readFileSync(join(lesson, 'index.mdx'), 'utf8');
const cases = new Map([...mdx.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
  .map(match => [match[1], match[2]]));
const navy = 'rgb(0, 0, 128)';
const crimson = 'rgb(220, 20, 60)';
const expectations = {
  'intro.html': [['#notice', 'color', navy], ['#label', 'color', crimson]],
  'order.html': [['#message', 'color', crimson], ['#message', 'font-size', '20px']],
  'defaults.html': [
    ['#plain', 'color', navy], ['#plain', 'margin-left', '0px'],
    ['#copy', 'color', navy], ['#copy', 'margin-left', '24px'],
    ['#reset', 'color', navy], ['#reset', 'margin-left', '0px'],
    ['#own', 'color', crimson], ['#own', 'margin-left', '0px'],
  ],
  'layers.html': [
    ['#message', 'color', crimson],
    ['#message', 'background-color', 'rgb(255, 255, 255)'],
  ],
  'warning.html': [['#bug', 'color', navy], ['#fixed', 'color', crimson]],
  'walkthrough.html': [['#title', 'font-size', '24px']],
  'stages.html': [['#child', 'font-size', '32px'], ['#grandchild', 'font-size', '32px']],
};
assert.deepEqual([...cases.keys()].sort(), Object.keys(expectations).sort());
if (selected && !cases.has(selected)) throw new Error(`Unknown HTML example: ${selected}`);

const context = await chromium.launchPersistentContext(
  join(process.env.TMPDIR, 'profile'), { channel: 'chrome', headless: true }
);
try {
  // Every example is self-contained. Reject any accidental external resource.
  await context.route('**/*', route => route.abort());
  const page = await context.newPage();
  console.log(`Browser: ${await page.evaluate(() => navigator.userAgent)}`);

  async function check(label, html, checks) {
    await page.setContent(html);
    const values = await page.evaluate(checks => checks.map(([selector, property]) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Missing ${selector}`);
      return getComputedStyle(element).getPropertyValue(property);
    }), checks);
    assert.deepEqual(values, checks.map(row => row[2]), label);
    console.log(label);
    checks.forEach(([selector, property], index) =>
      console.log(`  ${selector} ${property}: ${values[index]}`));
  }

  for (const [name, html] of cases) {
    if (selected && name !== selected) continue;
    await check(name, html, expectations[name]);
    if (name === 'intro.html') {
      await check('intro: remove child color',
        html.replace('.label { color: crimson; }', ''),
        [['#label', 'color', navy]]);
    }
    if (name === 'order.html') {
      await check('order: reverse rules', html.replace(
        '.message { color: navy; font-size: 20px; }\n  .message { color: crimson; }',
        '.message { color: crimson; }\n  .message { color: navy; font-size: 20px; }'
      ), [['#message', 'color', navy], ['#message', 'font-size', '20px']]);
    }
    if (name === 'walkthrough.html') {
      await check('walkthrough: drop D, C wins',
        html.replace('    .title { font-size: 24px; }\n', ''), [['#title', 'font-size', '28px']]);
      await check('walkthrough: no author rules, browser default',
        html.replace(/<style>[\s\S]*<\/style>/, ''), [['#title', 'font-size', '32px']]);
    }
    if (name === 'warning.html') {
      await check('warning: untick badge color', html.replace('.badge { color: navy; }', ''),
        [['#bug', 'color', crimson]]);
      await check('warning: remove parent importance',
        html.replace('crimson !important', 'crimson'), expectations[name]);
    }
  }

  if (!selected) {
    const quiz = parse(readFileSync(join(lesson, 'quiz.yaml'), 'utf8'));
    const quizChecks = {
      'parent-priority': [['#probe', 'color', navy]],
      'per-property': [['#probe', 'color', crimson], ['#probe', 'font-size', '22px']],
      'layer-before-specificity': [['#probe', 'color', crimson]],
      'style-attribute': [['#probe', 'color', crimson]],
      'revert-layer-fallback': [['#probe', 'color', navy]],
    };
    const quizAnswers = {
      'parent-priority': 'Navy',
      'per-property': 'Crimson and 22px',
      'layer-before-specificity': 'Crimson',
      'style-attribute': 'Crimson',
      'revert-layer-fallback': 'Navy',
    };
    const outputQuestions = quiz.questions.filter(question => question.type === 'output');
    assert.deepEqual(outputQuestions.map(question => question.id).sort(), Object.keys(quizChecks).sort());
    for (const question of outputQuestions) {
      assert.equal(question.lang, 'html');
      assert.equal(question.options.find(option => option.correct).text, quizAnswers[question.id]);
      await check(`quiz: ${question.id}`, question.code, quizChecks[question.id]);
    }

    const exercises = parse(readFileSync(join(lesson, 'exercises.yaml'), 'utf8')).exercises;
    for (const [id, checks] of [
      ['trace-child', [['#probe', 'color', navy], ['#probe', 'margin-left', '0px']]],
      ['rollback-layer', [['#themed', 'color', crimson], ['#restored', 'color', navy]]],
    ]) {
      const exercise = exercises.find(item => item.id === id);
      const html = exercise.prompt.match(/```html\n([\s\S]*?)\n```/)[1];
      await check(`exercise: ${id}`, html, checks);
      if (id === 'trace-child') {
        await check('exercise: explicitly inherit margin',
          html.replace('margin-left: unset', 'margin-left: inherit'),
          [['#probe', 'color', navy], ['#probe', 'margin-left', '24px']]);
      }
    }
    // Check the initial/revert distinction with the same concrete paragraph shape.
    const orderHtml = cases.get('order.html');
    for (const [value, expected] of [['initial', 'inline'], ['revert', 'block']]) {
      await check(`display: ${value}`, orderHtml.replace(
        '</style>', `.message { display: ${value}; }</style>`
      ), [['#message', 'display', expected]]);
    }
  }
  console.log('All selected browser checks passed.');
} finally {
  await context.close();
}
"""


def main() -> int:
    if len(sys.argv) > 2:
        print("Usage: verify_browser.py [HTML-fence-title]", file=sys.stderr)
        return 2
    lesson = Path(__file__).resolve().parent
    root = lesson.parents[4]
    with tempfile.TemporaryDirectory(prefix=".browser-check-", dir=lesson) as scratch:
        environment = os.environ.copy()
        environment.update(
            TMPDIR=scratch,
            CSS_LESSON_DIR=str(lesson),
            CSS_LESSON_CASE=sys.argv[1] if len(sys.argv) == 2 else "",
        )
        result = subprocess.run(
            ["node", "--input-type=module"],
            input=SCRIPT,
            text=True,
            cwd=root,
            env=environment,
            check=False,
        )
    return result.returncode


if __name__ == "__main__":
    raise SystemExit(main())
