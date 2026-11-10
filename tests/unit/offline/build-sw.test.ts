import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import * as sw from '../../../scripts/build-sw.mjs';

const stages = new Map([
  ['0-environment', { number: 0, dir: '0-environment', title: 'Environment and Tooling' }],
  ['1-python', { number: 1, dir: '1-python', title: 'The Python Language' }],
]);

describe('build-sw: classification', () => {
  it('maps files to URLs relative to the base', () => {
    expect(sw.urlFor('index.html')).toBe('');
    expect(sw.urlFor('learn/1-python/index.html')).toBe('learn/1-python/');
    expect(sw.urlFor('_astro/app.js')).toBe('_astro/app.js');
    expect(sw.urlFor('404.html')).toBe('404.html');
  });

  it('puts lessons and modules in stage packages, overviews and shell in app', () => {
    expect(sw.classify('learn/1-python/basics/x/index.html', stages)).toBe('stage:1');
    expect(sw.classify('learn/1-python/basics/index.html', stages)).toBe('stage:1');
    expect(sw.classify('learn/1-python/basics/x/diagram.svg', stages)).toBe('stage:1');
    expect(sw.classify('learn/1-python/index.html', stages)).toBe('app');
    expect(sw.classify('cheatsheets/0-environment/index.html', stages)).toBe('stage:0');
    expect(sw.classify('assessments/1-python/exam/index.html', stages)).toBe('stage:1');
    expect(sw.classify('cheatsheets/index.html', stages)).toBe('app');
    expect(sw.classify('index.html', stages)).toBe('app');
    expect(sw.classify('pagefind/pagefind.js', stages)).toBe('app');
    expect(sw.classify('_astro/x.js', stages)).toBe('app');
    expect(sw.classify('runtimes/pyodide/pyodide.asm.wasm', stages)).toBe('runtime:pyodide');
    expect(sw.classify('runtimes/manifest.json', stages)).toBe('app');
  });

  it('falls back to the folder name when the plan is missing', () => {
    expect(sw.classify('learn/7-infrastructure/docker/index.html', new Map())).toBe('stage:7');
    expect(sw.stageFromDir('3-systems')).toEqual({ number: 3, dir: '3-systems', title: 'Systems' });
    expect(sw.stageFromDir('glossary')).toBeUndefined();
  });

  it('skips the worker, the manifest and source maps', () => {
    expect(sw.isSkipped('sw.js')).toBe(true);
    expect(sw.isSkipped('offline-manifest.json')).toBe(true);
    expect(sw.isSkipped('_astro/a.js.map')).toBe(true);
    expect(sw.isSkipped('_astro/a.js')).toBe(false);
  });
});

describe('build-sw: manifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sea-sw-'));
  const put = (rel: string, body: string) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  };
  put('index.html', '<h1>home</h1>');
  put('offline/index.html', '<h1>offline</h1>');
  put('_astro/a.js', 'console.log(1)');
  put('learn/1-python/index.html', 'stage');
  put('learn/1-python/basics/x/index.html', 'lesson');
  put('runtimes/pyodide/pyodide.mjs', 'export {}');
  put('runtimes/manifest.json', JSON.stringify({ runtimes: { pyodide: { version: '314.0.7' } } }));
  put('sw.js', 'old');
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const m = sw.buildManifest(dir, { stagesByDir: stages, generated: '2026-01-01T00:00:00.000Z' });

  it('groups files with sizes and hashes in a stable order', () => {
    expect(m.packages.map((p: { key: string }) => p.key)).toEqual(['app', 'runtime:pyodide', 'stage:1']);
    const app = m.packages[0];
    expect(app.precache).toBe('install');
    expect(app.files.map((f: { u: string }) => f.u).sort()).toEqual(['', '_astro/a.js', 'learn/1-python/', 'offline/', 'runtimes/manifest.json']);
    expect(app.files.every((f: { h: string }) => /^[0-9a-f]{16}$/.test(f.h))).toBe(true);
    expect(m.packages[1].description).toContain('Pyodide 314.0.7');
    expect(m.packages[2].title).toBe('Stage 1 · The Python Language');
    expect(m.packages[2].pages).toBe(1);
    expect(m.totalBytes).toBe(m.packages.reduce((a: number, p: { bytes: number }) => a + p.bytes, 0));
    expect(m.coreBytes).toBeLessThan(m.totalBytes);
  });

  it('changes the version only when content changes', () => {
    const again = sw.buildManifest(dir, { stagesByDir: stages, generated: 'x' });
    expect(again.version).toBe(m.version);
    put('learn/1-python/basics/x/index.html', 'lesson v2');
    const changed = sw.buildManifest(dir, { stagesByDir: stages });
    expect(changed.version).not.toBe(m.version);
    expect(changed.packages.find((p: { key: string }) => p.key === "app")?.version).toBe(m.packages[0].version);
  });

  it('stamps the worker with the build constants', () => {
    const out = sw.renderServiceWorker(readFileSync('src/sw/sw.js', 'utf8'), m);
    expect(out).toContain(`"version":"${m.version}"`);
    expect(out).toContain('"install":["app"]');
    expect(out).toContain('"background":["runtime:pyodide"]');
    expect(out.indexOf('const SEA_BUILD')).toBeLessThan(out.indexOf("const PREFIX = 'sea-v1-'"));
  });
});
