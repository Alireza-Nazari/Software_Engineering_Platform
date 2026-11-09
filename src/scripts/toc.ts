/**
 * TOC scroll spy: marks the section currently being read (aria-current="true") in the rail.
 * Owner: foundation.
 */
const links = new Map<string, HTMLAnchorElement>();
document.querySelectorAll<HTMLAnchorElement>('[data-toc] a[data-toc-link]').forEach((a) => links.set(a.dataset.tocLink!, a));
const targets = [...links.keys()].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);

if (targets.length) {
  const visible = new Set<string>();
  let current = '';
  const set = (id: string) => {
    if (id === current) return;
    current = id;
    links.forEach((a, k) => (k === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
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
