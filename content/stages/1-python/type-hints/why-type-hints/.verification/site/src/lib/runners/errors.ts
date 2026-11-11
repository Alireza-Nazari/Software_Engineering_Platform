/**
 * Friendly explanations for the errors learners meet most often. The real traceback is always
 * shown as well; these add one plain-language sentence on what it usually means and what to
 * check first. Pure; owner: runners.
 */

export interface ErrorHint {
  /** Short title: "NameError: a name is used before it exists". */
  title: string;
  /** What to check first. */
  hint: string;
}

const PY: Record<string, (msg: string) => ErrorHint> = {
  SyntaxError: (m) => ({
    title: 'Python could not parse the code',
    hint: /never closed|was not closed|unexpected EOF/.test(m)
      ? 'A bracket, parenthesis or quote is opened but never closed. Check the line shown and the lines just above it.'
      : /expected ':'/.test(m)
        ? 'Lines that start a block (if, for, while, def, class, with, try) end with a colon.'
        : /invalid syntax\. Perhaps you forgot a comma/.test(m)
          ? 'Two values sit next to each other without a comma between them.'
          : 'The caret (^) points at where Python got confused; the real mistake is often just before it.',
  }),
  IndentationError: () => ({
    title: 'The indentation does not match the structure',
    hint: 'Every line in a block needs the same indentation (4 spaces is the convention), and a line ending in a colon must be followed by an indented line.',
  }),
  TabError: () => ({ title: 'Tabs and spaces are mixed', hint: 'Indent with spaces only. The editor inserts 4 spaces when you press Tab.' }),
  NameError: (m) => {
    const name = /name '([^']+)' is not defined/.exec(m)?.[1];
    return {
      title: name ? `The name "${name}" does not exist at this point` : 'A name is used before it exists',
      hint: 'Check the spelling and capitalisation, that the assignment or def runs before this line, and that the import is present. Strings need quotes.',
    };
  },
  UnboundLocalError: () => ({
    title: 'A local variable is read before it is assigned',
    hint: 'Assigning to a name anywhere inside a function makes it local to the whole function. Read the outer value through a parameter, or declare it global / nonlocal if you really mean to rebind it.',
  }),
  TypeError: (m) => ({
    title: 'An operation got a value of the wrong type',
    hint: /not subscriptable/.test(m)
      ? 'Square brackets were used on a value that does not support indexing (often None, an int or a function you forgot to call).'
      : /not callable/.test(m)
        ? 'Parentheses were used on a value that is not a function. A variable may be shadowing a function name.'
        : /can only concatenate|unsupported operand/.test(m)
          ? 'The two sides of the operator have incompatible types. Convert one explicitly, for example str(n) or int(text).'
          : /argument/.test(m)
            ? 'The function was called with the wrong number or kind of arguments. Compare the call with the def line.'
            : 'Print type(value) for the values on the failing line to see which one is not what you expected.',
  }),
  ValueError: () => ({ title: 'The type is right but the value is not acceptable', hint: 'For int() and float(), the text must look like a number. For unpacking, the number of names must equal the number of values.' }),
  IndexError: () => ({ title: 'An index is outside the sequence', hint: 'Valid indexes run from 0 to len(seq) - 1. Off-by-one loops (range(len(seq) + 1)) are the usual cause.' }),
  KeyError: (m) => ({ title: `The key ${m || ''} is not in the dictionary`.replace(/\s+/g, ' '), hint: 'Use key in d to test first, or d.get(key, default) when a missing key is normal.' }),
  AttributeError: (m) => ({
    title: 'The object has no such attribute or method',
    hint: /'NoneType'/.test(m)
      ? 'The value is None. A function without a return statement returns None, and in-place methods such as list.sort() return None too.'
      : 'Check the spelling, and print type(obj) to confirm the object is the type you expect.',
  }),
  ZeroDivisionError: () => ({ title: 'Division by zero', hint: 'Check the divisor before dividing, or handle the empty case (for example an average of an empty list).' }),
  RecursionError: () => ({ title: 'The recursion never reaches its base case', hint: 'Make sure each recursive call moves toward the base case and that the base case is checked first.' }),
  ModuleNotFoundError: (m) => ({
    title: 'The module is not available',
    hint: /No module named '(numpy|pandas|requests|matplotlib|flask|django|fastapi|pydantic|sqlalchemy|scipy)'/.test(m)
      ? 'The browser runtime ships only the Python standard library. Run this example on your own machine (see the lesson for setup) to use third-party packages.'
      : 'Check the module name. In the playground, files you create can be imported by name (utils.py → import utils).',
  }),
  ImportError: () => ({ title: 'The import failed', hint: 'The module exists but the name you import from it does not. Check the spelling, or look for a circular import between your files.' }),
  EOFError: () => ({ title: 'input() found no more input', hint: 'The program asked for more lines than were provided. Type the input when prompted, or add lines in the Input panel.' }),
  AssertionError: () => ({ title: 'An assertion failed', hint: 'The condition after assert was false. Compare the values shown under it.' }),
  StopIteration: () => ({ title: 'next() was called on an exhausted iterator', hint: 'Iterators can be consumed only once. Pass a default: next(it, None).' }),
  FileNotFoundError: () => ({ title: 'The file does not exist', hint: 'In the browser, files live in a temporary in-memory folder. In the playground, create the file first, or write it before reading it.' }),
  OverflowError: () => ({ title: 'A number is too large for this operation', hint: 'Floats have a maximum of about 1.8e308. Python ints are unbounded, so stay in ints where you can.' }),
  MemoryError: () => ({ title: 'The program ran out of memory', hint: 'The browser gives the runtime limited memory. Look for a structure that grows without bound.' }),
  KeyboardInterrupt: () => ({ title: 'Execution was stopped', hint: 'The program was interrupted by Stop or by the time limit.' }),
};

/** Hint for a Python exception type and message, or null when there is nothing useful to add. */
export function explainPythonError(type: string, message: string): ErrorHint | null {
  const f = PY[type];
  return f ? f(message) : null;
}

/** Hint for an error message from SQLite (sql.js). */
export function explainSqlError(message: string): ErrorHint | null {
  let m: RegExpExecArray | null;
  if ((m = /no such table: (\S+)/.exec(message)))
    return { title: `There is no table named ${m[1]}`, hint: 'Check the spelling, create the table first, or pick the seed database that contains it.' };
  if ((m = /no such column: (\S+)/.exec(message)))
    return { title: `There is no column named ${m[1]}`, hint: 'Check the spelling and which table it belongs to. Quote text values with single quotes: \'Ada\', not "Ada".' };
  if ((m = /near "([^"]*)": syntax error/.exec(message)))
    return { title: `SQLite could not parse the statement near "${m[1]}"`, hint: 'Check commas between columns, the order of clauses (SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT) and a missing semicolon between statements.' };
  if (/UNIQUE constraint failed/.test(message)) return { title: 'A UNIQUE or PRIMARY KEY value is duplicated', hint: 'Another row already has this value in a column that must be unique.' };
  if (/NOT NULL constraint failed/.test(message)) return { title: 'A required column is missing a value', hint: 'Provide a value for every NOT NULL column without a default.' };
  if (/FOREIGN KEY constraint failed/.test(message)) return { title: 'A foreign key points at a row that does not exist', hint: 'Insert the referenced row first, or delete dependent rows before the row they reference.' };
  if (/ambiguous column name/.test(message)) return { title: 'The column name exists in more than one table', hint: 'Prefix it with the table name or alias: o.id instead of id.' };
  return null;
}

/** Hint for an uncaught JavaScript / TypeScript error line ("Uncaught TypeError: …"). */
export function explainJsError(line: string): ErrorHint | null {
  if (/is not defined/.test(line)) return { title: 'A name is used before it exists', hint: 'Check the spelling, and that let / const / function declarations run before this line.' };
  if (/is not a function/.test(line)) return { title: 'A value that is not a function was called', hint: 'Check the method name and the type of the value you call it on.' };
  if (/Cannot read properties of (undefined|null)/.test(line))
    return { title: 'A property was read from undefined or null', hint: 'The object you index is missing. Optional chaining (obj?.prop) handles values that may be absent.' };
  if (/before initialization/.test(line)) return { title: 'A let / const was used before its declaration ran', hint: 'Move the declaration above the first use (the temporal dead zone).' };
  if (/Assignment to constant variable/.test(line)) return { title: 'A const binding was reassigned', hint: 'Use let if the name must be rebound; const objects can still be mutated.' };
  return null;
}
