/**
 * Glossary model (SPEC Part 9.6 "a searchable glossary with backlinks"). Pure and
 * dependency-free: used by the Astro build (src/lib/glossary/data.ts), by
 * scripts/build-glossary.mjs (Node native type stripping) and by unit tests. Owner: discover.
 *
 * Sources are the glossary.yaml files beside each lesson. One entry per distinct term (case-
 * and accent-insensitive). A term defined in several lessons keeps every definition, the
 * earliest lesson in curriculum order first. Backlinks are:
 *   definedIn    the lessons whose glossary.yaml defines the term
 *   mentionedIn  other written lessons whose text uses the term or one of its aliases
 */

export interface GlossaryLessonRef {
  lessonId: string;
  code: string;
  title: string;
  stage: number;
  href: string;
  /** Curriculum order, for sorting. */
  order: number;
}

export interface GlossaryTermInput {
  term: string;
  definition: string;
  aliases?: string[];
  seeAlso?: string[];
}

export interface GlossarySource {
  lesson: GlossaryLessonRef;
  terms: GlossaryTermInput[];
}

export interface GlossaryDefinition {
  /** Inline Markdown as authored. */
  text: string;
  lesson: GlossaryLessonRef;
}

export interface GlossaryEntry {
  slug: string;
  term: string;
  /** Index letter A-Z, or '#' for terms starting with a digit or symbol. */
  letter: string;
  aliases: string[];
  definitions: GlossaryDefinition[];
  seeAlso: { label: string; slug: string | null }[];
  mentionedIn: GlossaryLessonRef[];
  /** Lowest stage that defines the term (for filtering). */
  stage: number;
}

export interface GlossaryIssue {
  level: 'error' | 'warning';
  message: string;
}

export function termKey(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function termSlug(s: string): string {
  const slug = termKey(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'term';
}

export function indexLetter(term: string): string {
  const c = termKey(term).replace(/^[^a-z0-9]+/, '').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

export function buildGlossary(
  sources: GlossarySource[],
  bodies: { lesson: GlossaryLessonRef; text: string }[] = [],
): { entries: GlossaryEntry[]; issues: GlossaryIssue[] } {
  const issues: GlossaryIssue[] = [];
  const byKey = new Map<string, GlossaryEntry & { rawSeeAlso: string[] }>();
  const sorted = [...sources].sort((a, b) => a.lesson.order - b.lesson.order);

  for (const src of sorted) {
    for (const t of src.terms) {
      const key = termKey(t.term);
      if (!key) {
        issues.push({ level: 'error', message: `${src.lesson.lessonId}: empty glossary term` });
        continue;
      }
      let e = byKey.get(key);
      if (!e) {
        e = { slug: '', term: t.term.trim(), letter: indexLetter(t.term), aliases: [], definitions: [], seeAlso: [], mentionedIn: [], stage: src.lesson.stage, rawSeeAlso: [] };
        byKey.set(key, e);
      } else if (e.definitions.some((d) => d.lesson.lessonId === src.lesson.lessonId)) {
        issues.push({ level: 'warning', message: `${src.lesson.lessonId}: term "${t.term}" is defined twice in the same lesson` });
        continue;
      } else {
        issues.push({ level: 'warning', message: `term "${t.term}" is defined in ${e.definitions[0]!.lesson.lessonId} and again in ${src.lesson.lessonId} (both definitions are shown; keep them consistent)` });
      }
      e.definitions.push({ text: t.definition.trim(), lesson: src.lesson });
      e.stage = Math.min(e.stage, src.lesson.stage);
      for (const a of t.aliases ?? []) if (!e.aliases.some((x) => termKey(x) === termKey(a)) && termKey(a) !== key) e.aliases.push(a.trim());
      for (const s of t.seeAlso ?? []) if (!e.rawSeeAlso.some((x) => termKey(x) === termKey(s))) e.rawSeeAlso.push(s.trim());
    }
  }

  // Unique slugs (two terms can normalize to the same slug, e.g. "C++" and "C").
  const used = new Set<string>();
  const sortKey = (t: string) => termKey(t).replace(/^[^a-z0-9]+/, '');
  const entries = [...byKey.values()].sort((a, b) => sortKey(a.term).localeCompare(sortKey(b.term), 'en'));
  for (const e of entries) {
    let s = termSlug(e.term);
    for (let i = 2; used.has(s); i++) s = `${termSlug(e.term)}-${i}`;
    used.add(s);
    e.slug = s;
  }

  // Resolve aliases (an alias that is itself a defined term keeps pointing at that term).
  const resolve = new Map<string, GlossaryEntry>();
  for (const [k, e] of byKey) resolve.set(k, e);
  for (const e of entries) {
    for (const a of e.aliases) {
      const k = termKey(a);
      const other = resolve.get(k);
      if (other && other !== e) {
        if (byKey.has(k)) continue;
        issues.push({ level: 'warning', message: `alias "${a}" is used by both "${other.term}" and "${e.term}"` });
        continue;
      }
      resolve.set(k, e);
    }
  }
  for (const e of entries) {
    e.seeAlso = e.rawSeeAlso.map((label) => {
      const target = resolve.get(termKey(label));
      if (!target) issues.push({ level: 'warning', message: `term "${e.term}": seeAlso "${label}" is not a glossary term` });
      return { label: target ? target.term : label, slug: target && target !== e ? target.slug : null };
    });
  }

  // Backlinks: written lessons whose text mentions the term or an alias (word boundaries).
  for (const e of entries) {
    const defining = new Set(e.definitions.map((d) => d.lesson.lessonId));
    const re = mentionPattern([e.term, ...e.aliases]);
    const seen = new Set<string>();
    for (const b of bodies) {
      if (defining.has(b.lesson.lessonId) || seen.has(b.lesson.lessonId)) continue;
      if (re.test(b.text)) {
        seen.add(b.lesson.lessonId);
        e.mentionedIn.push(b.lesson);
      }
    }
    e.mentionedIn.sort((a, b) => a.order - b.order);
  }

  return { entries: entries.map(({ rawSeeAlso: _r, ...e }) => e), issues };
}

/** Regex that matches any of the phrases as whole words, case-insensitively. */
export function mentionPattern(phrases: string[]): RegExp {
  const alts = phrases
    .map((p) => p.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  // \b only works next to word characters; use lookarounds so terms like "C++" still match.
  return new RegExp(`(?<![\\w-])(?:${alts.join('|')})(?![\\w-])`, 'i');
}

/** Strips MDX/Markdown noise that would cause false backlinks (front matter, imports, tags). */
export function plainText(mdx: string): string {
  return mdx
    .replace(/^---[\s\S]*?\n---\n/, '')
    .replace(/^import .*$/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\]\([^)]*\)/g, ']');
}

/** Compact record served at /glossary/terms.json for the Cmd-K palette. */
export interface GlossaryQuickTerm {
  term: string;
  slug: string;
  aliases: string[];
  /** Plain-text definition, truncated. */
  hint: string;
}

export function toQuickTerms(entries: GlossaryEntry[], max = 140): GlossaryQuickTerm[] {
  return entries.map((e) => {
    const d = (e.definitions[0]?.text ?? '').replace(/[`*_]/g, '').replace(/\s+/g, ' ');
    return { term: e.term, slug: e.slug, aliases: e.aliases, hint: d.length > max ? `${d.slice(0, max - 1).trimEnd()}…` : d };
  });
}
