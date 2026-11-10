/**
 * Pure text-editing commands for the textarea editor: indent / dedent (Tab, Shift+Tab),
 * Enter with auto-indent, smart Backspace in leading whitespace, and toggle line comment
 * (Ctrl/Cmd+/). Each takes the text and selection and returns the new text and selection, so
 * they are unit-tested without a DOM. Owner: runners.
 */
import type { RunLang } from '../../../lib/runners/types';

export interface EditState {
  value: string;
  start: number;
  end: number;
}

export const indentUnit = (lang: RunLang) => (lang === 'python' ? '    ' : '  ');
const COMMENT: Record<RunLang, string> = { python: '#', sql: '--', ts: '//' };
const OPEN_CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

function lineStart(value: string, pos: number) {
  return value.lastIndexOf('\n', pos - 1) + 1;
}
function lineEnd(value: string, pos: number) {
  const i = value.indexOf('\n', pos);
  return i === -1 ? value.length : i;
}

/** Start offsets of every line touched by the selection. */
function selectedLines(s: EditState): number[] {
  const first = lineStart(s.value, s.start);
  // A selection ending at column 0 does not include that last line.
  const endPos = s.end > s.start && s.value[s.end - 1] === '\n' ? s.end - 1 : s.end;
  const starts = [first];
  let i = s.value.indexOf('\n', first);
  while (i !== -1 && i < endPos) {
    starts.push(i + 1);
    i = s.value.indexOf('\n', i + 1);
  }
  return starts;
}

export function indent(s: EditState, lang: RunLang): EditState {
  const unit = indentUnit(lang);
  if (s.start === s.end || !s.value.slice(s.start, s.end).includes('\n')) {
    const col = s.start - lineStart(s.value, s.start);
    const pad = unit.length - (col % unit.length);
    const ins = ' '.repeat(pad);
    const value = s.value.slice(0, s.start) + ins + s.value.slice(s.end);
    return { value, start: s.start + pad, end: s.start + pad };
  }
  const lines = selectedLines(s);
  let value = s.value;
  for (let k = lines.length - 1; k >= 0; k--) value = value.slice(0, lines[k]) + unit + value.slice(lines[k]);
  return { value, start: s.start + unit.length, end: s.end + unit.length * lines.length };
}

export function dedent(s: EditState, lang: RunLang): EditState {
  const unit = indentUnit(lang).length;
  const lines = selectedLines(s);
  let value = s.value;
  let start = s.start;
  let end = s.end;
  for (let k = lines.length - 1; k >= 0; k--) {
    const ls = lines[k]!;
    const m = /^ */.exec(value.slice(ls, ls + unit))!;
    const n = m[0].length;
    if (!n) continue;
    value = value.slice(0, ls) + value.slice(ls + n);
    end -= Math.min(n, Math.max(0, end - ls));
    if (k === 0) start -= Math.min(n, Math.max(0, start - ls));
  }
  return { value, start, end };
}

export function newline(s: EditState, lang: RunLang): EditState {
  const unit = indentUnit(lang);
  const ls = lineStart(s.value, s.start);
  const before = s.value.slice(ls, s.start);
  const baseIndent = /^[ \t]*/.exec(before)![0];
  const trimmed = before.replace(/\s+$/, '');
  const prevChar = trimmed.at(-1) ?? '';
  const nextChar = s.value[s.end] ?? '';
  let extra = '';
  if (lang === 'python' && prevChar === ':' && !/^\s*#/.test(before)) extra = unit;
  if (prevChar in OPEN_CLOSE) extra = unit;
  if (extra && OPEN_CLOSE[prevChar] === nextChar) {
    const ins = `\n${baseIndent}${extra}\n${baseIndent}`;
    const value = s.value.slice(0, s.start) + ins + s.value.slice(s.end);
    const caret = s.start + 1 + baseIndent.length + extra.length;
    return { value, start: caret, end: caret };
  }
  // Python: after return / pass / break / continue / raise, the next line dedents one level.
  let indentStr = baseIndent + extra;
  if (lang === 'python' && /^\s*(return|pass|break|continue|raise)\b/.test(before) && baseIndent.length >= unit.length) indentStr = baseIndent.slice(unit.length);
  const ins = `\n${indentStr}`;
  const value = s.value.slice(0, s.start) + ins + s.value.slice(s.end);
  const caret = s.start + ins.length;
  return { value, start: caret, end: caret };
}

/** Backspace inside leading spaces removes back to the previous indent stop. Null = default. */
export function smartBackspace(s: EditState, lang: RunLang): EditState | null {
  if (s.start !== s.end || s.start === 0) return null;
  const ls = lineStart(s.value, s.start);
  const before = s.value.slice(ls, s.start);
  if (!before.length || /[^ ]/.test(before)) return null;
  const unit = indentUnit(lang).length;
  const remove = before.length % unit || unit;
  const value = s.value.slice(0, s.start - remove) + s.value.slice(s.start);
  return { value, start: s.start - remove, end: s.start - remove };
}

export function toggleComment(s: EditState, lang: RunLang): EditState {
  const mark = COMMENT[lang];
  const lines = selectedLines(s);
  const texts = lines.map((ls) => s.value.slice(ls, lineEnd(s.value, ls)));
  const nonBlank = texts.filter((t) => t.trim());
  const allCommented = nonBlank.length > 0 && nonBlank.every((t) => t.trimStart().startsWith(mark));
  const minIndent = Math.min(...nonBlank.map((t) => /^ */.exec(t)![0].length), Infinity);
  let value = s.value;
  let start = s.start;
  let end = s.end;
  for (let k = lines.length - 1; k >= 0; k--) {
    const ls = lines[k]!;
    const text = texts[k]!;
    if (!text.trim()) continue;
    if (allCommented) {
      const at = ls + text.indexOf(mark);
      const len = mark.length + (value[at + mark.length] === ' ' ? 1 : 0);
      value = value.slice(0, at) + value.slice(at + len);
      end -= len;
      if (k === 0 && start > at) start -= Math.min(len, start - at);
    } else {
      const at = ls + (Number.isFinite(minIndent) ? minIndent : 0);
      value = value.slice(0, at) + `${mark} ` + value.slice(at);
      end += mark.length + 1;
      if (k === 0 && start >= at) start += mark.length + 1;
    }
  }
  return { value, start: Math.max(0, start), end: Math.max(0, end) };
}
