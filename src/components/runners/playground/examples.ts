/** Example projects offered by the playground (copied into a new project when opened). Owner: runners. */
import type { RunLang } from '../../../lib/runners/types';

export interface ExampleProject {
  id: string;
  title: string;
  summary: string;
  lang: RunLang;
  /** SQL: seed database for the project. */
  seed?: string;
  files: { name: string; content: string }[];
}

export const EXAMPLES: ExampleProject[] = [
  {
    id: 'hello',
    title: 'Hello, Python',
    summary: 'Variables, an f-string and a loop.',
    lang: 'python',
    files: [
      {
        name: 'main.py',
        content: `# Press Run (or Ctrl/Cmd + Enter). Everything runs in your browser.
name = "world"
print(f"Hello, {name}!")

squares = [n * n for n in range(1, 6)]
for n, sq in zip(range(1, 6), squares):
    print(f"{n} squared is {sq}")
`,
      },
    ],
  },
  {
    id: 'input',
    title: 'Reading input',
    summary: 'input() with a prompt, converting text to numbers, handling bad input.',
    lang: 'python',
    files: [
      {
        name: 'main.py',
        content: `name = input("What is your name? ")
while True:
    text = input("How old are you? ")
    try:
        age = int(text)
        break
    except ValueError:
        print(f"{text!r} is not a whole number, try again.")

print(f"{name}, in ten years you will be {age + 10}.")
`,
      },
    ],
  },
  {
    id: 'tests',
    title: 'Tests with test_* functions',
    summary: 'A function and pytest-style tests. Press Run tests.',
    lang: 'python',
    files: [
      {
        name: 'stats.py',
        content: `def mean(values: list[float]) -> float:
    """Arithmetic mean; raises ValueError for an empty list."""
    if not values:
        raise ValueError("mean() of an empty list")
    return sum(values) / len(values)


def median(values: list[float]) -> float:
    ordered = sorted(values)
    mid = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[mid]
    return (ordered[mid - 1] + ordered[mid]) / 2


# ---- tests: every function named test_* runs when you press "Run tests"
import pytest


def test_mean():
    assert mean([1, 2, 3, 4]) == 2.5


def test_mean_empty():
    with pytest.raises(ValueError):
        mean([])


@pytest.mark.parametrize("values, expected", [([3, 1, 2], 2), ([4, 1, 3, 2], 2.5)])
def test_median(values, expected):
    assert median(values) == expected
`,
      },
    ],
  },
  {
    id: 'modules',
    title: 'A project with modules',
    summary: 'Two files: main.py imports shapes.py.',
    lang: 'python',
    files: [
      {
        name: 'main.py',
        content: `from shapes import Circle, Rectangle

shapes = [Circle(1.5), Rectangle(2, 3), Circle(0.5)]
for shape in sorted(shapes, key=lambda s: s.area()):
    print(f"{shape!r:<22} area = {shape.area():6.2f}")
`,
      },
      {
        name: 'shapes.py',
        content: `import math
from dataclasses import dataclass


@dataclass
class Circle:
    radius: float

    def area(self) -> float:
        return math.pi * self.radius ** 2


@dataclass
class Rectangle:
    width: float
    height: float

    def area(self) -> float:
        return self.width * self.height
`,
      },
    ],
  },
  {
    id: 'sql-shop',
    title: 'SQL: the shop database',
    summary: 'Joins and aggregates over the shop seed database.',
    lang: 'sql',
    seed: 'shop',
    files: [
      {
        name: 'revenue.sql',
        content: `-- Runs against a fresh copy of the "shop" seed database every time.
SELECT c.name,
       COUNT(DISTINCT o.id)                   AS orders,
       ROUND(SUM(i.quantity * i.unit_price), 2) AS spent
FROM customers AS c
LEFT JOIN orders AS o      ON o.customer_id = c.id AND o.status <> 'cancelled'
LEFT JOIN order_items AS i ON i.order_id = o.id
GROUP BY c.id
ORDER BY spent DESC NULLS LAST;
`,
      },
    ],
  },
  {
    id: 'ts-basics',
    title: 'TypeScript basics',
    summary: 'Types, interfaces and array methods. Types are stripped, not checked.',
    lang: 'ts',
    files: [
      {
        name: 'main.ts',
        content: `interface Task {
  id: number;
  title: string;
  done: boolean;
}

const tasks: Task[] = [
  { id: 1, title: 'Read the lesson', done: true },
  { id: 2, title: 'Do the exercises', done: false },
  { id: 3, title: 'Review flashcards', done: false },
];

const open = tasks.filter((t) => !t.done).map((t) => t.title);
console.log('Open tasks:', open);
console.log(\`\${tasks.length - open.length} of \${tasks.length} done\`);
`,
      },
    ],
  },
];
