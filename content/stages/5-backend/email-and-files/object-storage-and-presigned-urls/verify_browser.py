"""Run the companion browser check from this folder with .lab-venv/bin/python."""
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

BROWSER_CHECK = r'''
import { chromium } from '@playwright/test';
const browser = await chromium.launch({channel: 'chrome', headless: true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [1440, 390]) {
    for (const colorScheme of ['light', 'dark']) {
      await page.setViewportSize({width, height: 900});
      await page.emulateMedia({colorScheme});
      await page.goto('http://127.0.0.1:18765');
      await page.locator('#file').setInputFiles({
        name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('hello\n')
      });
      const put = page.waitForRequest(request => request.method() === 'PUT');
      await page.getByRole('button', {name: 'Upload', exact: true}).click();
      const request = await put;
      if (new URL(request.url()).port !== '18766') throw new Error('Wrong byte path');
      if (request.postData() !== 'hello\n') throw new Error('Wrong stored body');
      await page.getByText('State: ready.').waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) throw new Error(`Page overflow at ${width}`);
      console.log(`Browser upload: ${width}px ${colorScheme}, ready, no overflow`);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Browser runtime errors: 0');
} finally { await browser.close(); }
'''


def main() -> None:
    folder = Path(__file__).resolve().parent
    for port in (18765, 18766):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", port))
    server = subprocess.Popen(
        [sys.executable, "-B", str(folder / "upload_lab.py")],
        stdout=subprocess.DEVNULL,
    )
    try:
        for attempt in range(50):
            if server.poll() is not None:
                raise RuntimeError("local server stopped")
            try:
                with urlopen("http://127.0.0.1:18765", timeout=1):
                    break
            except URLError:
                time.sleep(0.1)
        else:
            raise RuntimeError("local server did not start")
        subprocess.run(
            ["node", "--input-type=module"], input=BROWSER_CHECK,
            text=True, cwd=folder, check=True, timeout=60,
        )
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == "__main__":
    main()
