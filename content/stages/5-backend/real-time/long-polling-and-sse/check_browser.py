"""Browser checks using the repository's Playwright dependency and installed Chrome.

Optionally pass --lesson-url URL while the academy dev server is running.
Screenshots and the temporary browser profile stay inside this lesson folder.
"""
import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from feed_lab import make_server


BROWSER_CHECK = r'''
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const [port, profile, lessonUrl, outputDir] = process.argv.slice(1);
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chrome', headless: true, viewport: {width: 390, height: 844}
});
try {
  for (const mode of ['sse', 'poll']) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${port}/?mode=${mode}`);
    await page.waitForFunction(() => document.querySelector('#events').textContent.includes('3: shipped'));
    const before = await page.locator('#events').innerText();
    const lastId = Number(before.trim().split('\n').at(-1).split(':')[0]);
    if (mode === 'sse') {
      await page.waitForRequest(request => request.url().endsWith('/events') &&
        request.headers()['last-event-id'] === String(lastId), {timeout: 10000});
    }
    await page.getByRole('button', {name: 'Publish delivered'}).click();
    await page.waitForFunction(id => document.querySelector('#events').textContent.includes(`${id}: delivered`), lastId + 1);
    await page.getByRole('button', {name: 'Stop', exact: true}).click();
    assert.equal(await page.locator('#connection').innerText(), 'Stopped');
    assert.deepEqual(errors, []);
    console.log(`${mode}: replay, publication, stop${mode === 'sse' ? ', automatic reconnect' : ''}: PASS`);
    await page.close();
  }
  if (lessonUrl) {
    for (const width of [1440, 390]) {
      for (const theme of ['light', 'dark']) {
        const page = await context.newPage();
        await page.setViewportSize({width, height: 900});
        await page.addInitScript(value => localStorage.setItem('sea:theme', value), theme);
        await page.goto(lessonUrl);
        await page.getByRole('heading', {name: 'Long polling and Server-Sent Events', exact: true}).waitFor();
        const diagrams = page.locator('[data-mermaid]');
        assert.equal(await diagrams.count(), 5);
        for (const diagram of await diagrams.all()) {
          await diagram.scrollIntoViewIfNeeded();
          await diagram.locator('[data-mermaid-render] svg').waitFor({timeout: 15000});
        }
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const cell = page.locator('.runnable').first();
        await cell.scrollIntoViewIfNeeded();
        await cell.getByRole('button', {name: /^Run Python code/}).click();
        await cell.getByText('Matches the expected output.', {exact: false}).waitFor({timeout: 60000});
        await page.screenshot({path: `${outputDir}/review-${width}-${theme}.png`, fullPage: true});
        console.log(`lesson ${width}px ${theme}: diagrams, overflow, runnable cell: PASS`);
        await page.close();
      }
    }
    console.log('Inspect the four saved screenshots for diagram and text legibility.');
  }
} finally {
  await context.close();
}
'''


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lesson-url", default="")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    server = make_server(0)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        with TemporaryDirectory(prefix=".browser-check-", dir=folder) as profile:
            subprocess.run(
                ["node", "--input-type=module", "-e", BROWSER_CHECK,
                 str(server.server_port), profile, args.lesson_url, str(folder)],
                cwd=folder.parents[4], check=True,
            )
    finally:
        server.shutdown()
        server.server_close()
        worker.join()


if __name__ == "__main__":
    main()
