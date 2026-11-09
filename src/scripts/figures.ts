/**
 * Figure downloads: serializes the first <svg> inside a figure to an .svg file, or rasterizes
 * it (2x) to .png on the current surface color. Delegated; loaded once. Owner: foundation.
 */
function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'figure';
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function serialize(svg: SVGSVGElement): { text: string; width: number; height: number } {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const box = svg.getBoundingClientRect();
  const width = Math.ceil(box.width) || 800;
  const height = Math.ceil(box.height) || 600;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  // Resolve CSS custom properties used in inline styles/attributes so the file stands alone.
  const cs = getComputedStyle(document.documentElement);
  const text = new XMLSerializer().serializeToString(clone).replace(/var\((--[a-z0-9-]+)\)/gi, (_, v: string) => cs.getPropertyValue(v).trim() || 'currentColor');
  return { text, width, height };
}

document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-figure-download]');
  if (!btn) return;
  const fig = btn.closest('[data-figure]');
  // First rendered SVG: responsive diagrams (MemoryDiagram) ship a wide and a compact layout
  // and hide one with CSS; download the one the reader is looking at.
  const svg = [...(fig?.querySelectorAll<SVGSVGElement>('[data-figure-canvas] svg:not([aria-hidden="true"][width="14"])') ?? [])].find((el) => el.getClientRects().length > 0);
  const img = fig?.querySelector<HTMLImageElement>('[data-figure-canvas] img');
  const name = slug(fig?.querySelector('.figure-text')?.textContent ?? 'figure');
  if (!svg) {
    if (img) {
      const a = document.createElement('a');
      a.href = img.src;
      a.download = name;
      a.click();
    }
    return;
  }
  const { text, width, height } = serialize(svg);
  if (btn.dataset.figureDownload === 'svg') {
    save(new Blob([text], { type: 'image/svg+xml' }), `${name}.svg`);
    return;
  }
  const image = new Image();
  image.onload = () => {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(image, 0, 0, width, height);
    canvas.toBlob((b) => b && save(b, `${name}.png`), 'image/png');
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
});
