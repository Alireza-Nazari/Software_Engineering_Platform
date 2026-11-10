import { describe, expect, it } from 'vitest';
import { emptyFilters, isFiltering, rowMatches, type ExplorerRow } from '../../../src/components/home/explorer';
import { CAPSTONE } from '../../../src/components/home/capstone';

const row = (p: Partial<ExplorerRow> = {}): ExplorerRow => ({
  stage: '1',
  status: 'missing',
  depth: 'core',
  difficulty: '',
  origin: 'roadmap',
  text: '1.01.15 references, mutability and aliasing basics',
  level: 'none',
  ...p,
});

describe('curriculum explorer filters', () => {
  it('matches everything with empty filters', () => {
    expect(isFiltering(emptyFilters())).toBe(false);
    expect(rowMatches(row(), emptyFilters())).toBe(true);
  });
  it('searches every term in title, code and module', () => {
    expect(rowMatches(row(), { ...emptyFilters(), q: 'aliasing 1.01' })).toBe(true);
    expect(rowMatches(row(), { ...emptyFilters(), q: 'aliasing decorators' })).toBe(false);
  });
  it('filters by status, with "written" meaning draft or complete', () => {
    const f = { ...emptyFilters(), status: 'written' };
    expect(rowMatches(row(), f)).toBe(false);
    expect(rowMatches(row({ status: 'draft' }), f)).toBe(true);
    expect(rowMatches(row({ status: 'complete' }), { ...emptyFilters(), status: 'draft' })).toBe(false);
  });
  it('filters by mastery buckets', () => {
    const m = (mastery: string, level: ExplorerRow['level']) => rowMatches(row({ level }), { ...emptyFilters(), mastery });
    expect(m('none', 'none')).toBe(true);
    expect(m('active', 'learning')).toBe(true);
    expect(m('active', 'proficient')).toBe(false);
    expect(m('strong', 'proficient')).toBe(true);
    expect(m('mastered', 'proficient')).toBe(false);
  });
  it('filters by stage, depth, difficulty and origin', () => {
    expect(rowMatches(row(), { ...emptyFilters(), stage: '2' })).toBe(false);
    expect(rowMatches(row({ depth: 'awareness' }), { ...emptyFilters(), depth: 'awareness' })).toBe(true);
    expect(rowMatches(row(), { ...emptyFilters(), difficulty: 'beginner' })).toBe(false);
    expect(rowMatches(row({ origin: 'additional' }), { ...emptyFilters(), origin: 'roadmap' })).toBe(false);
  });
});

describe('capstone outline', () => {
  it('has one project per stage with unique milestone ids', () => {
    expect(CAPSTONE.map((c) => c.stage)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const c of CAPSTONE) {
      const ids = c.milestones.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(c.slug).toBe(`capstone-s${c.stage}`);
    }
  });
});
