/**
 * TOC scroll spy: marks the section currently being read (aria-current="true") in the rail,
 * expands only that section's H3 entries (data-open) and keeps the active entry visible when
 * the rail itself scrolls. Owner: foundation.
 */
const links = new Map<string, HTMLAnchorElement>();
document.querySelectorAll<HTMLAnchorElement>('[data-toc] a[data-toc-link]').forEach((a) => links.set(a.dataset.tocLink!, a));
const targets = [...links.keys()].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);

if (targets.length) {
  const visible = new Set<string>();
  let current = '';
  const rail = document.querySelector<HTMLElement>('[data-toc]');
  rail?.setAttribute('data-collapsing', '');
  const scroller = rail; // the sticky rail is its own scroll container (lesson.css)
  const set = (id: string) => {
    if (id === current) return;
    current = id;
    links.forEach((a, k) => (k === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const section = links.get(id)?.closest('li')?.dataset.parent;
    rail?.querySelectorAll<HTMLElement>('li[data-depth="3"]').forEach((li) => li.toggleAttribute('data-open', li.dataset.parent === section));
    // Keep the active entry inside the rail's own scroll area (never scrolls the page).
    const a = links.get(id);
    if (a && scroller && scroller.scrollHeight > scroller.clientHeight) {
      const top = a.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      if (top < scroller.scrollTop + 24 || top > scroller.scrollTop + scroller.clientHeight - 48) {
        scroller.scrollTop = Math.max(0, top - scroller.clientHeight / 3);
      }
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id);
        else visible.delete(e.target.id);
      }
      const first = targets.find((t) => visible.has(t.id));
      if (first) set(first.id);
      else {
        // Between headings: the last heading above the viewport top is current.
        const above = targets.filter((t) => t.getBoundingClientRect().top < 120);
        if (above.length) set(above[above.length - 1]!.id);
      }
    },
    { rootMargin: '-64px 0px -60% 0px', threshold: [0, 1] },
  );
  targets.forEach((t) => io.observe(t));
}
