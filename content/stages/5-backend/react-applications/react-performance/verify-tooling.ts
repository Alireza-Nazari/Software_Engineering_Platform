import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { ensureTools, toolDirectory, toolRequire } from './verification-tools.ts';

type Fence = { lang: string; meta: string; code: string };
export async function verifyTooling(fences: Fence[], dom: any) {
  ensureTools({ eslint: '10.15.0', 'eslint-plugin-react-hooks': '7.1.1',
    'typescript-eslint': '8.73.0', webpack: '5.113.0', 'webpack-cli': '7.3.1' });
  const require = createRequire(import.meta.url);
  const workspace = mkdtempSync(join(toolDirectory, 'build-'));
  const run = (entry: string, args: string[]) => {
    const result = spawnSync(process.execPath, [entry, ...args], {
      cwd: workspace, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production' },
    });
    return result;
  };
  try {
    mkdirSync(join(workspace, 'src'));
    // Resolve the exact repository React and Vite; lint/webpack tools resolve in the parent cache.
    mkdirSync(join(workspace, 'node_modules'));
    for (const name of ['react', 'react-dom', 'scheduler', 'vite']) {
      symlinkSync(dirname(require.resolve(`${name}/package.json`)), join(workspace, 'node_modules', name));
    }
    writeFileSync(join(workspace, 'package.json'), '{"type":"module"}');
    for (const title of ['eslint.config.mjs', 'vite.config.mjs', 'webpack.config.mjs']) {
      const fence = fences.find(f => f.meta === ` title="${title}"`)!;
      assert.ok(fence, `Missing ${title}`);
      writeFileSync(join(workspace, title), fence.code);
    }
    const apps = fences.filter(f => f.lang === 'tsx');
    for (const [i, app] of apps.entries()) writeFileSync(join(workspace, 'src', `app-${i}.tsx`), app.code);
    const eslint = join(dirname(toolRequire.resolve('eslint/package.json')), 'bin/eslint.js');
    const lint = run(eslint, ['src', '--max-warnings', '0']);
    assert.equal(lint.status, 0, lint.stdout + lint.stderr);
    writeFileSync(join(workspace, 'src', 'app-0.tsx'), apps[0].code.replace('[query]', '[]'));
    const stale = run(eslint, ['src', '--max-warnings', '0']);
    assert.equal(stale.status, 1);
    assert.match(stale.stdout, /react-hooks\/exhaustive-deps/);
    console.log('Hooks recommended flat config passes both apps and catches the missing query dependency');

    const entry = `
      import { createElement, Profiler } from 'react';
      import { createRoot } from 'react-dom/client';
      import { flushSync } from 'react-dom';
      const root = createRoot(document.getElementById('root'));
      function report(id, phase) { console.log(id + ' ' + phase); }
      flushSync(() => root.render(createElement(Profiler, { id: 'Production', onRender: report },
        createElement('p', null, 'Profiling works'))));
      flushSync(() => root.unmount());
    `;
    writeFileSync(join(workspace, 'src/index.js'), entry);
    writeFileSync(join(workspace, 'index.html'), '<div id="root"></div><script type="module" src="/src/index.js"></script>');
    const vite = join(dirname(require.resolve('vite/package.json')), 'bin/vite.js');
    const viteResult = run(vite, ['build', '--mode', 'production']);
    assert.equal(viteResult.status, 0, viteResult.stdout + viteResult.stderr);
    const html = readFileSync(join(workspace, 'dist/index.html'), 'utf8');
    const asset = html.match(/src="([^"]+\.js)"/)![1];
    const webpack = join(dirname(toolRequire.resolve('webpack-cli/package.json')), 'bin/cli.js');
    const webpackResult = run(webpack, ['--mode', 'production']);
    assert.equal(webpackResult.status, 0, webpackResult.stdout + webpackResult.stderr);
    for (const [name, path] of [['Vite', join(workspace, 'dist', asset)], ['webpack', join(workspace, 'dist/main.js')]]) {
      const output: string[] = [];
      dom.document.body.innerHTML = '<div id="root"></div>';
      runInNewContext(readFileSync(path, 'utf8'), {
        document: dom.document, window: dom, self: dom, navigator: dom.navigator,
        MutationObserver: dom.MutationObserver, performance, setTimeout, clearTimeout,
        console: { log: (value: string) => output.push(value), error: console.error },
      });
      assert.deepEqual(output, ['Production mount']);
      console.log(`${name} production alias: Profiler onRender runs`);
    }
    const profiling = readFileSync(require.resolve('react-dom/profiling'), 'utf8');
    assert.match(profiling, /react-dom-profiling\.profiling\.js/);
    const implementation = readFileSync(join(dirname(require.resolve('react-dom/package.json')), 'cjs/react-dom-profiling.profiling.js'), 'utf8');
    assert.match(implementation, /require\("scheduler"\)/);
    assert.doesNotMatch(implementation, /scheduler\/tracing/);
    assert.throws(() => require.resolve('scheduler/tracing'));
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}
