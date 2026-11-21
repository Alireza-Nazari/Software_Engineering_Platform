import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const directory = dirname(fileURLToPath(import.meta.url));
export const lessonDirectory = dirname(directory);
export const outputDirectory = join(directory, '.lab');

export function fences(markdown) {
  return [...markdown.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
    .map((match) => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

export async function buildLab() {
  mkdirSync(outputDirectory, { recursive: true });
  const markdown = readFileSync(join(lessonDirectory, 'index.mdx'), 'utf8');
  const files = fences(markdown).filter((block) => block.lang === 'tsx' && /title="[a-z]+\.tsx"/.test(block.meta));
  for (const file of files) {
    const name = /title="([a-z]+\.tsx)"/.exec(file.meta)?.[1];
    if (!name) throw new Error('Each TSX example must have a filename title');
    writeFileSync(join(outputDirectory, name), file.code + '\n');
  }
  const entry = `
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import LocalBooking from './local';
import ContextBooking from './context';
import ZustandBooking, { useBooking } from './zustand';
import ReduxBooking, { store, bookingSlice } from './redux';
const panels = [
  ['local', LocalBooking], ['context', ContextBooking],
  ['zustand', ZustandBooking], ['redux', ReduxBooking],
] as const;
createRoot(document.getElementById('root')!).render(
  <StrictMode>{panels.map(([id, Component]) =>
    <section key={id} id={id} aria-label={id}>
      <h2>{id}</h2><Component />
    </section>
  )}</StrictMode>,
);
Object.assign(window, { bookingLab: { useBooking, store, bookingSlice } });
`;
  writeFileSync(join(outputDirectory, 'entry.tsx'), entry);
  const result = await build({
    entryPoints: [join(outputDirectory, 'entry.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    logLevel: 'silent',
  });
  const script = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>State ownership lab</title>
<style>
:root { color-scheme: light dark; font-family: system-ui, sans-serif; }
body { max-width: 48rem; margin: auto; padding: 1rem; }
section { border: 1px solid; border-radius: .5rem; padding: 1rem; margin-block: 1rem; }
button { font: inherit; padding: .5rem; cursor: pointer; }
</style></head><body><h1>One booking, four ways</h1>
<p>Each panel has its own booking. Add seats and compare its picker and summary.</p>
<div id="root"></div><script>${script}</script></body></html>`;
  writeFileSync(join(outputDirectory, 'index.html'), html);
  return { markdown, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildLab();
  console.log('Built .lab/index.html (local, context, Zustand, Redux Toolkit).');
}
