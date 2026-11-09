import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcademyDB, _setDBForTests } from '../../../src/lib/db';
import {
  addHighlight,
  createNote,
  deleteNote,
  isBookmarked,
  listBookmarks,
  listHighlights,
  listNotes,
  parseTags,
  removeHighlight,
  restoreNote,
  setBookmark,
  updateNote,
} from '../../../src/lib/notes';
import { escapeHtml, excerpt, renderMarkdown, safeUrl } from '../../../src/lib/notes/markdown';
import { findQuote } from '../../../src/lib/notes/anchor';

describe('notes, bookmarks, highlights store', () => {
  let db: AcademyDB;
  beforeEach(() => {
    db = new AcademyDB(`notes-${Math.random().toString(36).slice(2)}`);
    _setDBForTests(db);
  });
  afterEach(async () => {
    _setDBForTests(null);
    await db.delete();
  });

  it('creates, updates, soft-deletes and restores notes', async () => {
    const n = await createNote({ lessonId: 'l1', title: 'T', body: 'b' });
    await createNote({ title: 'free' });
    expect((await listNotes('l1')).map((x) => x.id)).toEqual([n.id]);
    expect(await listNotes()).toHaveLength(2);
    const u = await updateNote(n.id, { body: 'b2', tags: ['x'] });
    expect(u?.body).toBe('b2');
    expect(u!.updatedAt).toBeGreaterThanOrEqual(n.updatedAt);
    await deleteNote(n.id);
    expect(await listNotes('l1')).toHaveLength(0);
    expect((await db.notes.get(n.id))?.deletedAt).toBeTypeOf('number');
    await restoreNote(n.id);
    expect(await listNotes('l1')).toHaveLength(1);
  });

  it('toggles lesson and section bookmarks', async () => {
    await setBookmark('l1', true, { label: 'Lesson' });
    await setBookmark('l1', true, { anchor: 'worked-example', label: 'Worked example' });
    expect(await isBookmarked('l1')).toBe(true);
    expect(await listBookmarks('l1')).toHaveLength(2);
    await setBookmark('l1', false);
    expect(await isBookmarked('l1')).toBe(false);
    expect(await isBookmarked('l1', 'worked-example')).toBe(true);
    // re-bookmarking resurrects the soft-deleted record
    await setBookmark('l1', true);
    expect(await isBookmarked('l1')).toBe(true);
  });

  it('stores and removes highlights', async () => {
    const h = await addHighlight({ lessonId: 'l1', quote: 'x', prefix: '', suffix: '', color: 'yellow' });
    expect(await listHighlights('l1')).toHaveLength(1);
    await removeHighlight(h.id);
    expect(await listHighlights('l1')).toHaveLength(0);
  });

  it('parses tags', () => {
    expect(parseTags('#Python, recursion  #python bad! ok-tag')).toEqual(['python', 'recursion', 'ok-tag']);
  });
});

describe('safe Markdown renderer', () => {
  it('escapes raw HTML and scripts', () => {
    const html = renderMarkdown('<script>alert(1)</script> <img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });
  it('neutralises javascript: links', () => {
    expect(renderMarkdown('[x](javascript:alert(1))')).toContain('href="#"');
    expect(safeUrl('https://a.b/c?d=1&amp;e=2')).toBe('https://a.b/c?d=1&amp;e=2');
    expect(safeUrl('//evil.com')).toBe('#');
    expect(renderMarkdown('[docs](https://docs.python.org/3/)')).toContain('rel="noopener noreferrer"');
  });
  it('renders the supported subset', () => {
    const html = renderMarkdown('# Title\n\nSome **bold** and *it* and `a < b`.\n\n- [x] done\n- todo\n\n1. one\n2. two\n\n> quote\n\n```py\nx = 1 < 2\n```\n\n---');
    expect(html).toContain('<h3>Title</h3>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>it</em>');
    expect(html).toContain('<code>a &lt; b</code>');
    expect(html).toContain('data-checked="true"');
    expect(html).toContain('<ol><li>one</li><li>two</li></ol>');
    expect(html).toContain('<blockquote><p>quote</p></blockquote>');
    expect(html).toContain('<pre><code data-lang="py">x = 1 &lt; 2</code></pre>');
    expect(html).toContain('<hr>');
  });
  it('does not format inside code spans', () => {
    expect(renderMarkdown('`**x**`')).toBe('<p><code>**x**</code></p>');
  });
  it('excerpts plain text', () => {
    expect(excerpt('# H\n\n**a** [b](c) `d`')).toBe('H a b d');
    expect(excerpt('x'.repeat(200), 10)).toHaveLength(10);
    expect(escapeHtml(`"'`)).toBe('&quot;&#39;');
  });
});

describe('text-quote anchoring', () => {
  it('finds the occurrence whose context matches best', () => {
    const text = 'a list is mutable. a tuple is not mutable. mutable things change.';
    const sel = { quote: 'mutable', prefix: 'tuple is not ', suffix: '. mutable' };
    const at = findQuote(text, sel)!;
    expect(text.slice(at.start - 13, at.start)).toBe('tuple is not ');
    expect(findQuote(text, { quote: 'absent', prefix: '', suffix: '' })).toBeNull();
    // survives an edit to unrelated text
    expect(findQuote(`Intro changed. ${text}`, sel)).not.toBeNull();
  });
});
