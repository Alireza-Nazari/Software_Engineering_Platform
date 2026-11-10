/**
 * Ready-made programs for the visualizer lab, one per SPEC 6.1 topic that tracing can show.
 * Every program is short (fits on a phone screen) and deterministic. Owner: pyviz.
 */
export interface VizExample {
  id: string;
  title: string;
  /** What to watch, one sentence. */
  watch: string;
  code: string;
  /** Draw ints/strs as heap objects (binding lessons). */
  objects?: boolean;
}

export const VIZ_EXAMPLES: VizExample[] = [
  {
    id: 'binding',
    title: 'Names bind to objects',
    watch: 'Assignment moves an arrow; x = x + 1 makes a new int object instead of changing the old one.',
    objects: true,
    code: `x = 10
y = x
x = x + 1
print(x, y)
`,
  },
  {
    id: 'aliasing',
    title: 'Aliasing and mutation',
    watch: 'b = a copies the reference, so append through b is visible through a; list(a) builds a second list.',
    code: `a = [1, 2]
b = a
b.append(3)
c = list(a)
c.append(4)
print(a, b, c)
`,
  },
  {
    id: 'immutable-container',
    title: 'Immutable tuple, mutable contents',
    watch: 'The tuple never changes: its slot keeps referring to the same list, and the list changes.',
    code: `row = [2, 3]
t = (1, row)
t[1].append(4)
print(t)
`,
  },
  {
    id: 'call-stack',
    title: 'Function calls and the call stack',
    watch: 'Each call pushes a frame with its own names; return pops it and hands back a value.',
    code: `def area(w, h):
    return w * h

def total(rooms):
    s = 0
    for w, h in rooms:
        s = s + area(w, h)
    return s

print(total([(2, 3), (4, 5)]))
`,
  },
  {
    id: 'scope',
    title: 'Scope: local, enclosing, global (LEGB)',
    watch: 'Three frames each have their own x; inner() finds x in the enclosing frame (dashed row).',
    code: `x = "global"

def outer():
    x = "enclosing"
    def inner():
        print(x)
    inner()

outer()
print(x)
`,
  },
  {
    id: 'recursion',
    title: 'Recursion',
    watch: 'Frames of fact() stack up until the base case, then return values flow back down.',
    code: `def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)

print(fact(4))
`,
  },
  {
    id: 'generator',
    title: 'Generators suspend and resume',
    watch: 'yield suspends countdown() with its names intact; the next loop turn resumes the same frame.',
    code: `def countdown(n):
    while n > 0:
        yield n
        n -= 1

for k in countdown(3):
    print(k)
`,
  },
  {
    id: 'iterator',
    title: 'The iterator protocol',
    watch: 'iter() makes a separate iterator object that remembers its position; next() advances it.',
    code: `colors = ["red", "green"]
it = iter(colors)
first = next(it)
second = next(it)
print(first, second)
`,
  },
  {
    id: 'closure',
    title: 'Closures keep their variables',
    watch: 'After make_counter() returns, the inner function still holds n in a closure cell.',
    code: `def make_counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc

c = make_counter()
c()
print(c())
`,
  },
  {
    id: 'decorator',
    title: 'Decorator execution order',
    watch: 'The decorator runs once, at definition time; the wrapper runs at every call.',
    code: `def shout(func):
    print("decorating", func.__name__)
    def wrapper(name):
        return func(name).upper()
    return wrapper

@shout
def greet(name):
    return "hi " + name

print(greet("ada"))
`,
  },
  {
    id: 'classes',
    title: 'Classes, instances and inheritance',
    watch: 'The class body runs like a function; instances hold their own attributes; methods live on the class.',
    code: `class Animal:
    sound = "..."
    def __init__(self, name):
        self.name = name
    def speak(self):
        return self.name + " says " + self.sound

class Dog(Animal):
    sound = "woof"

d = Dog("Rex")
print(d.speak())
`,
  },
  {
    id: 'exceptions',
    title: 'Exceptions propagate through frames',
    watch: 'The error leaves parse(), then load(), until the try in main code catches it.',
    code: `def parse(text):
    return int(text)

def load(items):
    return [parse(t) for t in items]

try:
    nums = load(["1", "x"])
except ValueError as e:
    print("bad input:", e)
`,
  },
];
