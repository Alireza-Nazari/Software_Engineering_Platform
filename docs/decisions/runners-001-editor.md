# runners-001 — Textarea editor with a highlighted mirror instead of CodeMirror 6

Status: accepted for the parallel phase (revisit when dependencies can be added).

## Context

SPEC Part 5 §5 and the stack table name CodeMirror 6, lazy-loaded, for the playground editor.
`@codemirror/*` and `@lezer/*` are not in `node_modules`, and dependency installs are frozen for
the parallel teams.

## Decision

`src/components/runners/editor/CodeEditor.tsx`: a native `<textarea>` layered over an
`aria-hidden` mirror that shows the same text syntax-highlighted (`editor/highlight.ts`, a small
tokenizer for Python, SQL and TS/JS) with line numbers and an error-line marker. Both layers
wrap identically (`white-space: pre-wrap`), so there is no horizontal scrolling on phones.

Editing commands are pure functions (`editor/editing.ts`, unit tested): Tab / Shift+Tab indent and
dedent (lines or caret), Enter auto-indents (after `:` in Python, between brackets everywhere,
dedent after `return`/`pass`/`break`/`continue`/`raise`), Backspace removes one indent level in
leading whitespace, Ctrl/Cmd+/ toggles comments, Ctrl/Cmd+] and [ indent/dedent, Ctrl/Cmd+Enter
runs, Ctrl/Cmd+Shift+Enter runs tests. Edits are applied with `execCommand('insertText')`, so the
browser's own undo/redo keeps working (falls back to setting the value). Escape, then Tab, moves
focus out of the editor (announced through `aria-describedby`), the WCAG 2.1.2 "no keyboard trap"
pattern CodeMirror also uses.

Syntax colors map to semantic tokens (`--design`, `--success`, `--warning`, `--info`, `--confused`,
`--fg-subtle`, `--stage-5`) in `runners.css`, so light and dark themes come for free.

## Consequences

- Works with screen readers, IME, mobile keyboards and spell-check off, with no dependency.
- No autocomplete, bracket matching, folding, multiple cursors or search inside the editor.
  Files are lesson-sized; the full document is re-tokenized per keystroke (well under 1 ms for
  a few hundred lines).
- Migration path: add `codemirror`, `@codemirror/lang-python`, `@codemirror/lang-sql`,
  `@codemirror/lang-javascript` and swap `CodeEditor` behind the same props
  (`value`, `onChange`, `lang`, `label`, `onRun`, `onRunTests`, `errorLine`, `readOnly`).
  Requested in `docs/integration-notes/runners.md`.
