import { describe, expect, it } from 'vitest';
import { buildGlossary, indexLetter, mentionPattern, plainText, termSlug, toQuickTerms, type GlossaryLessonRef } from '../../../src/lib/glossary';
import { buildResources, matchesResource, normalizeUrl, type ReferenceInput } from '../../../src/lib/resources';

const lesson = (lessonId: string, order: number, stage = 1): GlossaryLessonRef => ({ lessonId, code: `1.01.${order}`, title: lessonId, stage, href: `/${lessonId}/`, order });

describe('glossary', () => {
  const a = lesson('s1/basics/aliasing', 15);
  const b = lesson('s1/basics/copying', 16);
  const c = lesson('s4/sql/joins', 300, 4);
  const { entries, issues } = buildGlossary(
    [
      {
        lesson: b,
        terms: [{ term: 'Mutable', definition: 'Can change (later wording).' }],
      },
      {
        lesson: a,
        terms: [
          { term: 'mutable', definition: 'Can change in place.', seeAlso: ['immutable', 'ghost term'] },
          { term: 'immutable', definition: 'Cannot change.', seeAlso: ['mutable'] },
          { term: 'alias', definition: 'A second reference.', aliases: ['aliases'] },
          { term: '`is` operator', definition: 'Identity test.' },
        ],
      },
    ],
    [
      { lesson: c, text: 'Rows are immutable once written; an alias table is used.' },
      { lesson: b, text: 'Unrelated text about immutability and the mutable default.' },
    ],
  );
  const byTerm = new Map(entries.map((e) => [e.term, e]));

  it('merges a term defined in two lessons, earliest lesson first, and reports it', () => {
    const m = byTerm.get('mutable')!;
    expect(m.definitions.map((d) => d.lesson.lessonId)).toEqual(['s1/basics/aliasing', 's1/basics/copying']);
    expect(issues.some((i) => i.message.includes('defined in s1/basics/aliasing and again in s1/basics/copying'))).toBe(true);
  });

  it('resolves see-also links and flags unknown ones', () => {
    expect(byTerm.get('mutable')!.seeAlso).toEqual([
      { label: 'immutable', slug: 'immutable' },
      { label: 'ghost term', slug: null },
    ]);
    expect(issues.some((i) => i.message.includes('ghost term'))).toBe(true);
  });

  it('finds backlinks by whole word, not substrings, excluding defining lessons', () => {
    expect(byTerm.get('immutable')!.mentionedIn.map((l) => l.lessonId)).toEqual(['s4/sql/joins']);
    // "immutability" must not count as "immutable"; copying defines "mutable" itself.
    expect(byTerm.get('mutable')!.mentionedIn.map((l) => l.lessonId)).toEqual([]);
    expect(byTerm.get('alias')!.mentionedIn.map((l) => l.lessonId)).toEqual(['s4/sql/joins']);
  });

  it('sorts alphabetically with index letters and unique slugs', () => {
    expect(entries.map((e) => e.term)).toEqual(['alias', 'immutable', '`is` operator', 'mutable']);
    expect(indexLetter('`is` operator')).toBe('I');
    expect(indexLetter('3-way handshake')).toBe('#');
    expect(termSlug('C++ & Rust')).toBe('c-rust');
    expect(new Set(entries.map((e) => e.slug)).size).toBe(entries.length);
  });

  it('builds palette records and matches symbol terms', () => {
    const quick = toQuickTerms(entries, 12);
    expect(quick.find((q) => q.term === 'mutable')!.hint).toBe('Can change…');
    expect(mentionPattern(['C++']).test('We use C++ here')).toBe(true);
    expect(mentionPattern(['C++']).test('(C++)')).toBe(true);
    expect(mentionPattern(['call by sharing']).test('Python uses call\nby sharing.')).toBe(true);
    expect(plainText('---\na: 1\n---\nimport X from "y";\n<Callout type="note">Hi [link](http://x)</Callout>')).not.toMatch(/import|Callout|http/);
  });
});

describe('resources', () => {
  const ref = (url: string, extra: Partial<ReferenceInput> = {}): ReferenceInput => ({ title: 'T', author: 'A', type: 'docs', url, why: 'why', free: true, offline: true, ...extra });
  const L = (id: string, order: number, stage: number) => ({ lessonId: id, code: 'x', title: id, stage, href: `/${id}/`, order });

  it('normalizes URLs for deduplication', () => {
    expect(normalizeUrl('http://www.Example.com/docs/?utm_source=x')).toBe('https://example.com/docs');
    expect(normalizeUrl('https://docs.python.org/3/#frag')).toBe('https://docs.python.org/3/#frag');
  });

  it('merges citations of the same URL across lessons and stages', () => {
    const { resources, issues } = buildResources([
      { lesson: L('s4/a/b', 300, 4), references: [ref('https://example.com/x', { why: 'later', verified: true, verifiedAt: '2026-11-10' })] },
      { lesson: L('s1/a/b', 10, 1), references: [ref('https://www.example.com/x/'), ref('https://other.org/', { type: 'book', free: false, offline: false })] },
    ]);
    expect(resources).toHaveLength(2);
    const x = resources[0]!;
    expect(x.citations.map((c) => c.lessonId)).toEqual(['s1/a/b', 's4/a/b']);
    expect(x.stages).toEqual([1, 4]);
    expect(x.verified).toBe(true);
    expect(issues).toEqual([]);
  });

  it('filters by type, stage, cost, offline, verified and text', () => {
    const { resources } = buildResources([{ lesson: L('s1/a/b', 1, 1), references: [ref('https://a.org/', { title: 'Fluent Python', type: 'book', free: false, offline: false })] }]);
    const r = resources[0]!;
    expect(matchesResource(r, {})).toBe(true);
    expect(matchesResource(r, { type: 'book', stage: 1, cost: 'paid', q: 'fluent' })).toBe(true);
    expect(matchesResource(r, { cost: 'free' })).toBe(false);
    expect(matchesResource(r, { offline: true })).toBe(false);
    expect(matchesResource(r, { verified: true })).toBe(false);
    expect(matchesResource(r, { stage: 2 })).toBe(false);
    expect(matchesResource(r, { q: 'fluent haskell' })).toBe(false);
  });
});
