/**
 * Lazy Mermaid renderer (ADR-0004). Loads the local `mermaid` package only when a diagram
 * approaches the viewport, maps design tokens to Mermaid theme variables, and re-renders
 * every diagram when the theme changes (sea:prefs-change). Owner: foundation.
 */
type MermaidAPI = typeof import('mermaid').default;

let mermaidPromise: Promise<MermaidAPI> | null = null;
let seq = 0;
const rendered = new Set<HTMLElement>();

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function themeVariables() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return {
    darkMode: dark,
    background: token('--surface'),
    fontFamily: token('--font-ui') || 'system-ui, sans-serif',
    fontSize: '14px',
    primaryColor: token('--surface-2'),
    primaryBorderColor: token('--border-strong'),
    primaryTextColor: token('--fg'),
    // Only hex tokens here: Mermaid's color math cannot parse color-mix() values.
    secondaryColor: token('--info-soft'),
    secondaryBorderColor: token('--info-border'),
    secondaryTextColor: token('--fg'),
    tertiaryColor: token('--surface-3'),
    tertiaryBorderColor: token('--border'),
    tertiaryTextColor: token('--fg'),
    lineColor: token('--fg-subtle'),
    textColor: token('--fg'),
    mainBkg: token('--surface-2'),
    nodeBorder: token('--border-strong'),
    clusterBkg: token('--surface'),
    clusterBorder: token('--border'),
    edgeLabelBackground: token('--surface'),
    noteBkgColor: token('--warning-soft'),
    noteBorderColor: token('--warning-border'),
    noteTextColor: token('--fg'),
    actorBkg: token('--surface-2'),
    actorBorder: token('--border-strong'),
    actorTextColor: token('--fg'),
    signalColor: token('--fg-muted'),
    signalTextColor: token('--fg'),
    labelBoxBkgColor: token('--surface-2'),
    labelBoxBorderColor: token('--border-strong'),
    labelTextColor: token('--fg'),
    loopTextColor: token('--fg-muted'),
    activationBkgColor: token('--surface-3'),
    activationBorderColor: token('--border-strong'),
    sequenceNumberColor: token('--fg-inverse'),
    errorBkgColor: token('--danger-soft'),
    errorTextColor: token('--danger'),
  };
}

async function load(): Promise<MermaidAPI> {
  mermaidPromise ??= import('mermaid').then((m) => m.default);
  return mermaidPromise;
}

async function render(el: HTMLElement) {
  const source = el.querySelector<HTMLElement>('[data-mermaid-source]');
  const target = el.querySelector<HTMLElement>('[data-mermaid-render]');
  if (!source || !target) return;
  el.dataset.state = 'loading';
  try {
    const mermaid = await load();
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: themeVariables(), flowchart: { htmlLabels: false, curve: 'basis' } });
    const { svg } = await mermaid.render(`sea-mermaid-${++seq}`, source.textContent ?? '');
    target.innerHTML = svg;
    const s = target.querySelector('svg');
    if (s) {
      s.removeAttribute('height');
      // Render at the diagram's natural width, never wider than the column. Without an explicit
      // width the SVG sits in a shrink-to-fit box and falls back to the 300px default.
      const natural = s.viewBox?.baseVal?.width;
      if (natural) s.style.setProperty('--w', `${Math.ceil(natural)}px`);
      s.style.removeProperty('max-width');
      s.setAttribute('role', 'presentation');
    }
    el.dataset.state = 'ready';
    rendered.add(el);
  } catch (err) {
    el.dataset.state = 'error';
    target.textContent = '';
    const msg = document.createElement('p');
    msg.className = 'mermaid-error';
    msg.textContent = `This diagram could not be rendered: ${(err as Error).message.split('\n')[0]}`;
    target.append(msg);
    console.error('[mermaid]', err);
  }
}

const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      void render(e.target as HTMLElement);
    }
  },
  { rootMargin: '400px 0px' },
);

function scan() {
  document.querySelectorAll<HTMLElement>('[data-mermaid]:not([data-state])').forEach((el) => {
    el.dataset.state = 'pending';
    io.observe(el);
  });
}
scan();

window.addEventListener('sea:prefs-change', () => {
  for (const el of rendered) void render(el);
});
// Print: make sure everything is rendered before the print dialog snapshots the page.
window.addEventListener('beforeprint', () => {
  document.querySelectorAll<HTMLElement>('[data-mermaid][data-state="pending"]').forEach((el) => void render(el));
});
