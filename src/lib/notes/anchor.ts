/**
 * Text-quote anchoring for highlights (W3C Web Annotation "TextQuoteSelector" style): a
 * highlight stores the quoted text plus a little context before and after, so it re-attaches
 * after small content edits. `findQuote` is pure; the DOM helpers walk the lesson body's text
 * nodes, skipping interactive islands whose DOM React owns. Owner: data.
 */

export interface QuoteSelector {
  quote: string;
  prefix: string;
  suffix: string;
}

export const CONTEXT_CHARS = 32;

/** Best match of a quote in text, scored by how much prefix/suffix context agrees. */
export function findQuote(text: string, sel: QuoteSelector): { start: number; end: number } | null {
  if (!sel.quote) return null;
  let best: { start: number; end: number; score: number } | null = null;
  let from = 0;
  for (;;) {
    const at = text.indexOf(sel.quote, from);
    if (at < 0) break;
    const before = text.slice(Math.max(0, at - sel.prefix.length), at);
    const after = text.slice(at + sel.quote.length, at + sel.quote.length + sel.suffix.length);
    let score = 0;
    for (let i = 1; i <= Math.min(before.length, sel.prefix.length); i++) {
      if (before[before.length - i] !== sel.prefix[sel.prefix.length - i]) break;
      score++;
    }
    for (let i = 0; i < Math.min(after.length, sel.suffix.length); i++) {
      if (after[i] !== sel.suffix[i]) break;
      score++;
    }
    if (!best || score > best.score) best = { start: at, end: at + sel.quote.length, score };
    from = at + 1;
  }
  return best ? { start: best.start, end: best.end } : null;
}

const SKIP = 'astro-island, script, style, svg, button, input, textarea, select, mark.sea-hl-skip, [data-no-highlight], .katex-mathml';

/** Text nodes of `root` that highlights may touch, in document order. */
export function textNodes(root: Element): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

/** Concatenated text of the allowed nodes and each node's start offset. */
export function textIndex(root: Element): { text: string; nodes: { node: Text; start: number }[] } {
  const nodes: { node: Text; start: number }[] = [];
  let text = '';
  for (const node of textNodes(root)) {
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  return { text, nodes };
}

function offsetOf(index: ReturnType<typeof textIndex>, container: Node, offset: number): number | null {
  if (container.nodeType === Node.TEXT_NODE) {
    const hit = index.nodes.find((n) => n.node === container);
    return hit ? hit.start + offset : null;
  }
  // Element boundary: the first allowed text node that starts at or after the boundary point.
  const r = document.createRange();
  r.setStart(container, offset);
  r.collapse(true);
  for (const n of index.nodes) if (r.comparePoint(n.node, 0) >= 0) return n.start;
  return index.text.length;
}

/** Describe a selection range inside root as a quote selector (null if empty/outside). */
export function describeRange(root: Element, range: Range): (QuoteSelector & { sectionId?: string }) | null {
  if (!root.contains(range.commonAncestorContainer)) return null;
  const index = textIndex(root);
  const s = offsetOf(index, range.startContainer, range.startOffset);
  const e = offsetOf(index, range.endContainer, range.endOffset);
  if (s === null || e === null || e <= s) return null;
  const raw = index.text.slice(s, e);
  // Trim surrounding whitespace so the quote is what the learner meant.
  const lead = raw.length - raw.trimStart().length;
  const trail = raw.length - raw.trimEnd().length;
  const start = s + lead;
  const end = e - trail;
  if (end - start < 1) return null;
  const quote = index.text.slice(start, end);
  return {
    quote,
    prefix: index.text.slice(Math.max(0, start - CONTEXT_CHARS), start),
    suffix: index.text.slice(end, end + CONTEXT_CHARS),
    sectionId: sectionOf(root, range.startContainer),
  };
}

/** id of the nearest preceding h2 inside root. */
export function sectionOf(root: Element, node: Node): string | undefined {
  const heads = [...root.querySelectorAll('h2[id]')];
  let found: string | undefined;
  for (const h of heads) {
    if (h === node || h.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING || h.contains(node)) found = h.id;
    else break;
  }
  return found;
}

/** Wrap [start, end) of the text index in <mark> elements. Returns the marks created. */
export function wrapRange(root: Element, start: number, end: number, make: () => HTMLElement): HTMLElement[] {
  const index = textIndex(root);
  const marks: HTMLElement[] = [];
  for (const { node, start: ns } of index.nodes) {
    const ne = ns + node.data.length;
    if (ne <= start || ns >= end) continue;
    const a = Math.max(start, ns) - ns;
    const b = Math.min(end, ne) - ns;
    if (b <= a || !node.data.slice(a, b).trim()) continue;
    let target = node;
    if (a > 0) target = target.splitText(a);
    if (b - a < target.data.length) target.splitText(b - a);
    const mark = make();
    target.parentNode!.insertBefore(mark, target);
    mark.append(target);
    marks.push(mark);
  }
  return marks;
}

/** Remove every highlight mark inside root, restoring the original text nodes. */
export function unwrapAll(root: Element, selector = 'mark.sea-hl'): void {
  for (const m of [...root.querySelectorAll(selector)]) {
    const parent = m.parentNode;
    if (!parent) continue;
    while (m.firstChild) parent.insertBefore(m.firstChild, m);
    parent.removeChild(m);
    parent.normalize();
  }
}
