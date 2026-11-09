/**
 * Demo data for /design (a fake lesson context so data-driven MDX components render).
 * Underscore files are not routes. Owner: foundation.
 */
import type { LessonRenderContext } from '../../contracts/lesson';
import type { DecisionNode } from '../../contracts/mdx';
import { getLesson } from '../../lib/curriculum';

const plan = getLesson('s1/basics/identity-and-membership')!;

export const demoLesson: LessonRenderContext = {
  id: 'design/demo',
  plan,
  frontmatter: {
    id: 's1/basics/identity-and-membership',
    code: '1.01.11',
    title: 'Identity and membership (demo)',
    stage: 1,
    module: 'basics',
    slug: 'identity-and-membership',
    order: 11,
    origin: 'roadmap',
    awareness: false,
    status: 'draft',
    version: '0.1.0',
    updated: new Date('2026-11-10'),
    syllabusItems: plan.items,
    prerequisites: [],
    related: [],
    usedLater: [],
    forwardRefs: [],
    estimatedMinutes: 30,
    difficulty: 'beginner',
    tags: [],
    objectives: ['Choose between `is` and `==`.', 'Predict the result of `in` on common containers.'],
    mastery: {
      recognize: ['Spot an `is` comparison that should be `==`.'],
      explain: ['Explain the difference between identity and equality.'],
      implement: ['Write a membership test against the right container.'],
    },
    references: [
      {
        title: 'The Python Language Reference: Comparisons',
        author: 'Python Software Foundation',
        type: 'docs',
        url: 'https://docs.python.org/3/reference/expressions.html#comparisons',
        section: '6.10 Comparisons',
        version: '3.13',
        why: 'The normative definition of identity and membership tests.',
        free: true,
        offline: true,
        license: 'PSF License',
        verified: false,
      },
    ],
  },
  quiz: [
    {
      id: 'q1',
      type: 'single',
      prompt: 'What does `a is b` test?',
      options: [
        { text: 'Whether both names refer to the same object', correct: true, explanation: '`is` compares identities, which never change during an object’s lifetime.' },
        { text: 'Whether the values are equal', correct: false, explanation: 'That is `==`, which calls `__eq__`.' },
      ],
    },
    {
      id: 'q2',
      type: 'output',
      prompt: 'What does this print?',
      code: 'x = [1]\ny = [1]\nprint(x is y)',
      lang: 'python',
      options: [
        { text: '`False`', correct: true, explanation: 'Two list displays create two distinct list objects.' },
        { text: '`True`', correct: false, explanation: 'The lists are equal but they are not the same object.' },
      ],
    },
    {
      id: 'q3',
      type: 'true-false',
      prompt: "`3 in {'a': 3}` is `True`.",
      answer: false,
      explanation: { true: '`in` on a dict tests keys, and 3 is a value here.', false: 'Right: dict membership tests keys only.' },
    },
  ],
  keyPoints: [
    { id: 'is-vs-eq', text: '`is` compares identity; `==` compares value.', card: { front: 'What does `is` compare?', back: 'Object identity.' } },
    { id: 'none', text: 'Test for `None` with `is None`.', card: { front: 'How do you test for None?', back: '`x is None`' } },
    { id: 'dict-in', text: '`in` on a dict tests **keys**, never values.', card: { front: 'What does `k in d` test?', back: 'Whether k is a key of d.' } },
  ],
  cards: [{ id: 'set-speed', front: 'Average cost of `x in s` for a set?', back: 'O(1)', tags: [] }],
  exercises: [
    {
      id: 'fix-admin',
      title: 'Fix the admin check',
      kind: 'debugging',
      bloom: 'apply',
      lang: 'python',
      prompt: '`is_admin` sometimes returns `False` for the name admin. Fix it.',
      starter: 'def is_admin(name: str) -> bool:\n    return name is "admin"\n',
      solution: 'def is_admin(name: str) -> bool:\n    return name == "admin"\n',
      tests: 'def test_admin():\n    assert is_admin("".join(["ad", "min"]))\n\ndef test_other():\n    assert not is_admin("guest")\n',
      hints: ['Which operator compares text?', 'Identity of equal strings is an implementation detail.'],
      rubric: [],
    },
    {
      id: 'design-lookup',
      title: 'Choose the container',
      kind: 'design',
      bloom: 'evaluate',
      prompt: 'You check 10,000 ids against a blocklist of 50,000 ids. Which container holds the blocklist, and why?',
      answer: 'A `set`: each membership test is O(1) on average instead of O(n) for a list.',
      hints: [],
      rubric: ['Names a hash-based container', 'States the average cost of one lookup', 'Estimates the total work'],
    },
  ],
  glossary: [],
};

export const demoTree: DecisionNode = {
  question: 'Do you need to change the collection after creating it?',
  options: [
    {
      label: 'No',
      next: { question: 'Do you need fast membership tests?', options: [{ label: 'Yes', next: { answer: 'frozenset', why: 'Immutable and hashable, with O(1) average membership.' } }, { label: 'No', next: { answer: 'tuple', why: 'Immutable, ordered, cheap to create.' } }] },
    },
    {
      label: 'Yes',
      next: {
        question: 'Do you look values up by a key?',
        options: [
          { label: 'Yes', next: { answer: 'dict', why: 'Maps keys to values with O(1) average lookup.' } },
          { label: 'No', next: { question: 'Do duplicates or order matter?', options: [{ label: 'Yes', next: { answer: 'list', why: 'Ordered, allows duplicates, O(1) append.' } }, { label: 'No', next: { answer: 'set', why: 'Unique items with O(1) average membership.' } }] } },
        ],
      },
    },
  ],
};

export const demoCode = `from dataclasses import dataclass


@dataclass(frozen=True)
class Point:
    x: float
    y: float

    def distance_to(self, other: "Point") -> float:
        return ((self.x - other.x) ** 2 + (self.y - other.y) ** 2) ** 0.5


print(Point(0, 0).distance_to(Point(3, 4)))`;

export const demoDiff = `def total(prices: list[float]) -> float:
-    result = 0
-    for p in prices:
-        result = result + p
-    return result
+    return sum(prices)`;
