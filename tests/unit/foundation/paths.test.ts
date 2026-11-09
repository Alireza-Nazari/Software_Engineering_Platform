import { describe, expect, it } from 'vitest';
import { lessonDirFromId, lessonIdFromPath } from '../../../src/lib/content/paths';
import { headingId, FULL_TEMPLATE, AWARENESS_TEMPLATE } from '../../../src/lib/content/template';

describe('content paths', () => {
  it('maps lesson files to ids and back', () => {
    expect(lessonIdFromPath('1-python/basics/integers/index.mdx')).toBe('s1/basics/integers');
    expect(lessonIdFromPath('1-python/basics/integers/quiz.yaml')).toBe('s1/basics/integers');
    expect(lessonIdFromPath('1-python/stage.mdx')).toBeNull();
    expect(lessonDirFromId('s1/basics/integers')).toBe('1-python/basics/integers');
    expect(lessonDirFromId('nope')).toBeNull();
  });
});

describe('lesson template', () => {
  it('has the 17 sections of SPEC 4.2 in order, section 2 automatic', () => {
    expect(FULL_TEMPLATE.map((s) => s.n)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(FULL_TEMPLATE.filter((s) => s.auto).map((s) => s.n)).toEqual([2]);
    expect(AWARENESS_TEMPLATE.some((s) => s.key === 'meet')).toBe(true);
  });
  it('heading ids match github-slugger for ASCII headings', () => {
    expect(headingId('Why this matters')).toBe('why-this-matters');
    expect(headingId('Core explanation (theory)')).toBe('core-explanation-theory');
  });
});
