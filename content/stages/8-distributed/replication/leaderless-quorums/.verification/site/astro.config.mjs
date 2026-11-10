// SE Academy — Astro configuration (owned by: foundation; see docs/CONTRACTS.md).
// Static output, MDX lessons, React islands, Tailwind v4, and the unified() markdown
// processor so our remark/rehype plugins run (Astro 7 defaults to Sätteri otherwise).
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { unified } from '@astrojs/markdown-remark';
import { remarkRunnableCells } from './src/lib/markdown/remark-runnable-cells.mjs';
import { remarkMermaid } from './src/lib/markdown/remark-mermaid.mjs';
import { remarkLessonTemplate } from './src/lib/markdown/remark-lesson-template.mjs';
import { rehypeExternalLinks } from './src/lib/markdown/rehype-external-links.mjs';
import { shikiCodeChrome } from './src/lib/markdown/shiki-code-chrome.mjs';

export default defineConfig({
  output: 'static',
  cacheDir: './.astro-cache',
  // Directory-style URLs (`/learn/1-python/`) work on every static server and in the offline zip.
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  // Fully offline product: no prefetch to other origins, no telemetry-dependent features.
  prefetch: false,
  devToolbar: { enabled: false },
  integrations: [mdx(), react()],
  markdown: {
    processor: unified({
      // Order matters: runnable cells claim ```python run / ```output pairs first,
      // then ```mermaid fences become <Mermaid> figures (everything else reaches Shiki),
      // then the lesson template inserts the auto-rendered objectives section.
      remarkPlugins: [remarkRunnableCells, remarkMermaid, remarkLessonTemplate],
      rehypePlugins: [rehypeExternalLinks],
    }),
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid', 'math'] },
    shikiConfig: {
      // Dual themes, switched by CSS on [data-theme]. No default color: tokens decide.
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false,
      wrap: false,
      transformers: [shikiCodeChrome()],
    },
  },
  vite: {
    cacheDir: './.vite-cache',
    plugins: [tailwindcss()],
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 1500 },
    // Pyodide and sql.js are served from /runtimes/ (copied by scripts/copy-runtimes.mjs),
    // never bundled through Vite.
    optimizeDeps: { exclude: ['pyodide', 'sql.js'] },
  },
});
