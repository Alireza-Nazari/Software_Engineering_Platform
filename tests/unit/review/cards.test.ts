import { describe, expect, it } from 'vitest';
import {
  applyEdit,
  deckCounts,
  matchesFilter,
  newCustomCard,
  newLessonCard,
  parseTags,
  plainText,
  reconcileLessonCard,
  renderCardMarkdown,
  reviewStreak,
  seedsFromLessonData,
  trueRetention,
  validateDraft,
} from '../../../src/lib/srs';

const NOW = new Date(2026, 2, 10, 12).getTime();
const DAY = 86_400_000;

describe('card generation', () => {
  it('emits one card per key point, then extra cards, with stable ids', () => {
    const seeds = seedsFromLessonData(
      's1/basics/x',
      [{ id: 'kp-a', card: { front: 'Q a', back: 'A a' } }, { id: 'kp-b', card: { front: 'Q b', back: 'A b' } }],
      [{ id: 'extra', front: 'Q e', back: 'A e', tags: ['t'] }],
    );
    expect(seeds.map((s) => s.id)).toEqual(['s1/basics/x#kp-a', 's1/basics/x#kp-b', 's1/basics/x#extra']);
    expect(seeds[0]!.tags).toEqual(['key-point']);
    expect(seeds[2]!.tags).toEqual(['t']);
  });

  it('reconciles content updates but never overwrites learner edits or resurrects deletes', () => {
    const seed = { id: 'l#a', lessonId: 'l', front: 'Q1', back: 'A1', tags: [] };
    const created = reconcileLessonCard(undefined, seed, NOW)!;
    expect(created.fsrs.state).toBe(0);
    expect(created.source).toBe('lesson');
    expect(reconcileLessonCard(created, seed, NOW + 1)).toBeNull();
    const updated = reconcileLessonCard(created, { ...seed, back: 'A2' }, NOW + 1)!;
    expect(updated.back).toBe('A2');
    expect(updated.fsrs).toEqual(created.fsrs); // scheduling kept
    const edited = applyEdit(created, { front: 'My Q', back: 'My A' }, NOW + 2);
    expect(edited.edited).toBe(true);
    expect(reconcileLessonCard(edited, { ...seed, back: 'A3' }, NOW + 3)).toBeNull();
    expect(reconcileLessonCard({ ...created, deletedAt: NOW }, { ...seed, back: 'A3' }, NOW + 3)).toBeNull();
  });

  it('keeps lesson order for cards created together', () => {
    const a = newLessonCard({ id: 'a', lessonId: 'l', front: 'f', back: 'b', tags: [] }, NOW, 0);
    const b = newLessonCard({ id: 'b', lessonId: 'l', front: 'f', back: 'b', tags: [] }, NOW, 1);
    expect(a.createdAt).toBeLessThan(b.createdAt);
  });

  it('creates and validates custom cards', () => {
    expect(validateDraft({ front: ' ', back: 'x' }).front).toBeTruthy();
    expect(validateDraft({ front: 'x', back: '' }).back).toBeTruthy();
    expect(validateDraft({ front: 'x', back: 'y' })).toEqual({});
    const c = newCustomCard('abc', { front: ' Q ', back: ' A ', tags: ['x'] }, NOW);
    expect(c.id).toBe('custom:abc');
    expect(c.front).toBe('Q');
    expect(c.source).toBe('custom');
    expect(parseTags('Python, big O ,python\nsql!')).toEqual(['python', 'big-o', 'sql']);
  });

  it('filters cards', () => {
    const base = newLessonCard({ id: 'a', lessonId: 'l', front: 'f', back: 'b', tags: [] }, NOW);
    expect(matchesFilter(base, 'new', NOW)).toBe(true);
    expect(matchesFilter({ ...base, suspended: true }, 'suspended', NOW)).toBe(true);
    const due = { ...base, fsrs: { ...base.fsrs, state: 2 as const, due: NOW - 1 } };
    expect(matchesFilter(due, 'due', NOW)).toBe(true);
    expect(matchesFilter({ ...due, fsrs: { ...due.fsrs, lapses: 5 } }, 'leech', NOW)).toBe(true);
    expect(matchesFilter({ ...base, deletedAt: 1 }, 'all', NOW)).toBe(false);
  });
});

describe('card markdown (learner text)', () => {
  it('escapes HTML and renders the supported subset', () => {
    expect(renderCardMarkdown('<script>alert(1)</script>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
    expect(renderCardMarkdown('Use `a <b>` and **bold** and *em*')).toBe('<p>Use <code>a &lt;b&gt;</code> and <strong>bold</strong> and <em>em</em></p>');
    expect(renderCardMarkdown('line1\nline2\n\n- x\n- y')).toBe('<p>line1<br>line2</p><ul><li>x</li><li>y</li></ul>');
    expect(renderCardMarkdown('Code:\n\n```python\nx = [1] * 3\n```')).toBe('<p>Code:</p><pre class="card-code" data-lang="python"><code>x = [1] * 3</code></pre>');
    expect(renderCardMarkdown('snake_case_name stays')).toBe('<p>snake_case_name stays</p>');
  });
  it('makes plain previews', () => {
    expect(plainText('**a** `b`\n\nc')).toBe('a b c');
    expect(plainText('x'.repeat(200), 10)).toHaveLength(10);
  });
});

describe('deck statistics', () => {
  it('counts deck states', () => {
    const a = newLessonCard({ id: 'a', lessonId: 'l', front: 'f', back: 'b', tags: [] }, NOW);
    const r = { ...a, id: 'r', fsrs: { ...a.fsrs, state: 2 as const, scheduled_days: 30 } };
    const c = deckCounts([a, r, { ...a, id: 'd', deletedAt: 1 }, newCustomCard('x', { front: 'q', back: 'a' }, NOW)]);
    expect(c).toMatchObject({ total: 3, fresh: 2, review: 1, mature: 1, custom: 1 });
  });
  it('computes true retention and streaks', () => {
    const logs = [
      { state: 2 as const, rating: 3 as const, reviewedAt: NOW },
      { state: 2 as const, rating: 1 as const, reviewedAt: NOW - DAY },
      { state: 1 as const, rating: 1 as const, reviewedAt: NOW - DAY },
      { state: 2 as const, rating: 4 as const, reviewedAt: NOW - 2 * DAY },
    ];
    expect(trueRetention(logs, NOW)).toEqual({ rate: 2 / 3, reviews: 3 });
    expect(reviewStreak(logs, NOW)).toBe(3);
    expect(reviewStreak(logs.slice(1), NOW)).toBe(2); // nothing yet today: streak counts to yesterday
    expect(trueRetention([], NOW).rate).toBeNull();
  });
});
