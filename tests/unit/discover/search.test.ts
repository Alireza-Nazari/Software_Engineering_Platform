import { describe, expect, it } from 'vitest';
import { isSubsequence, mergeRanges, rank, scoreItem, splitByRanges } from '../../../src/lib/search/match';
import { matchNotes, stripMarkdown } from '../../../src/lib/search/notes';
import { classify, safeExcerpt } from '../../../src/lib/search/pagefind';

describe('palette ranking', () => {
  const items = [
    { label: 'Lists of lists and nested comprehensions' },
    { label: 'Lists' },
    { label: 'Dictionaries', keywords: ['dict', 'mapping'] },
    { label: 'Knowledge Graph', hint: 'Zoomable map of concepts' },
    { label: 'Big-O notation' },
  ];

  it('prefers exact, then prefix, then word-start, then substring', () => {
    expect(rank(items, 'lists').map((s) => s.item.label).slice(0, 2)).toEqual(['Lists', 'Lists of lists and nested comprehensions']);
    expect(scoreItem({ label: 'Lists' }, 'lists')!.score).toBeGreaterThan(scoreItem({ label: 'Linked lists' }, 'lists')!.score);
    expect(scoreItem({ label: 'Big-O notation' }, 'o not')!.score).toBeGreaterThan(0);
  });

  it('matches keywords and hints, and fuzzy subsequences last', () => {
    expect(rank(items, 'mapping')[0]!.item.label).toBe('Dictionaries');
    expect(rank(items, 'zoomable')[0]!.item.label).toBe('Knowledge Graph');
    const fuzzy = rank(items, 'kngr');
    expect(fuzzy[0]!.item.label).toBe('Knowledge Graph');
    expect(fuzzy[0]!.score).toBeLessThan(60);
    expect(rank(items, 'zzz')).toEqual([]);
  });

  it('requires every word and returns highlight ranges', () => {
    expect(rank(items, 'lists nested').map((s) => s.item.label)).toEqual(['Lists of lists and nested comprehensions']);
    const s = scoreItem({ label: 'Knowledge Graph' }, 'graph')!;
    expect(splitByRanges('Knowledge Graph', s.ranges)).toEqual([
      { text: 'Knowledge ', hit: false },
      { text: 'Graph', hit: true },
    ]);
    expect(mergeRanges([[3, 5], [0, 2], [1, 4]])).toEqual([[0, 5]]);
    expect(isSubsequence('kg', 'knowledge graph')).toBe(true);
    expect(isSubsequence('gk', 'graph')).toBe(false);
  });
});

describe('notes search', () => {
  const notes = [
    { id: '1', title: 'Aliasing gotchas', body: 'A **shared** list changes everywhere. See [docs](http://x).', tags: ['python'], updatedAt: 1, lessonId: 's1/basics/x' },
    { id: '2', title: 'GC', body: 'Reference counting and the cyclic collector; aliasing matters.', tags: [], updatedAt: 5 },
    { id: '3', title: 'Deleted aliasing', body: 'gone', tags: [], updatedAt: 9, deletedAt: 10 },
  ];
  it('matches title, tags and body, ranks title hits first, skips deleted notes', () => {
    const hits = matchNotes(notes, 'aliasing');
    expect(hits.map((h) => h.id)).toEqual(['1', '2']);
    expect(hits[0]!.lessonId).toBe('s1/basics/x');
    expect(matchNotes(notes, 'python shared').map((h) => h.id)).toEqual(['1']);
    expect(matchNotes(notes, '')).toEqual([]);
  });
  it('strips Markdown for snippets', () => {
    expect(stripMarkdown('# T\n**b** `c` [l](u) ```py\nx\n```')).toBe('T b c l');
  });
});

describe('pagefind glue', () => {
  it('classifies result URLs', () => {
    expect(classify('/learn/1-python/basics/x/', '/')).toEqual({ kind: 'lesson', stage: 1 });
    expect(classify('/sea/learn/4-databases/sql/joins/#h', '/sea/')).toEqual({ kind: 'lesson', stage: 4 });
    expect(classify('/glossary/', '/')).toEqual({ kind: 'glossary', stage: null });
    expect(classify('/learn/1-python/', '/')).toEqual({ kind: 'page', stage: null });
  });
  it('keeps only <mark> tags in excerpts', () => {
    expect(safeExcerpt('a <mark>b</mark> <img src=x onerror=alert(1)> &lt;c&gt;')).toBe('a <mark>b</mark>  &lt;c&gt;');
  });
});
