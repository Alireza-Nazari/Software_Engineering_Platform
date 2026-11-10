/**
 * Build-time SVG sprite of every icon in src/components/ui/Icon.tsx (Lucide, ISC license).
 * Astro-rendered pages reference symbols with <use href="/icons.svg#i-Name"> so each icon is
 * ~100 bytes per use instead of ~400 inline. React islands import lucide-react directly.
 * Owner: foundation.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ICONS } from '../components/ui/icon-set';

export function GET() {
  const symbols = Object.entries(ICONS)
    .map(([name, Cmp]) => {
      const svg = renderToStaticMarkup(createElement(Cmp, { size: 24, strokeWidth: 1.75 }));
      const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
      return `<symbol id="i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`;
    })
    .join('');
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>`, { headers: { 'Content-Type': 'image/svg+xml' } });
}
