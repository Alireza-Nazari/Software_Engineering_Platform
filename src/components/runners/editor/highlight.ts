/**
 * A small, fast syntax highlighter for the editor overlay (Python, SQL, TypeScript/JavaScript).
 * It re-tokenizes the whole document on every keystroke (well under a millisecond for typical
 * lesson-sized files), never throws, and maps tokens to design-system colors via CSS classes
 * (`tok-*`, see runners.css). Lesson code blocks keep using Shiki at build time; this exists
 * because CodeMirror is not installed (docs/decisions/runners-001-editor.md). Pure; owner: runners.
 */
import type { RunLang } from '../../../lib/runners/types';

export type TokenKind = 'kw' | 'str' | 'com' | 'num' | 'fn' | 'builtin' | 'dec' | 'type' | 'const' | 'plain';
export interface Token {
  kind: TokenKind;
  text: string;
}

const PY_KW = new Set(
  'False None True and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try type while with yield'.split(' '),
);
const PY_BUILTIN = new Set(
  'abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip self cls Exception ValueError TypeError KeyError IndexError AttributeError RuntimeError StopIteration NotImplementedError ZeroDivisionError'.split(
    ' ',
  ),
);
const TS_KW = new Set(
  'abstract as async await break case catch class const continue debugger default delete do else enum export extends finally for from function get if implements import in instanceof interface let new of private protected public readonly return set static super switch this throw try type typeof var void while with yield keyof satisfies declare namespace'.split(
    ' ',
  ),
);
const TS_CONST = new Set('true false null undefined NaN Infinity'.split(' '));
const TS_TYPES = new Set('string number boolean bigint symbol any unknown never object void Array Record Map Set Promise Partial Readonly'.split(' '));
const TS_BUILTIN = new Set('console Math JSON Object Number String Boolean Date Error RegExp parseInt parseFloat structuredClone'.split(' '));
const SQL_KW = new Set(
  'select from where and or not null is in exists between like glob as on join inner left right full outer cross natural using group by having order asc desc limit offset union all intersect except distinct insert into values update set delete create table view index unique primary key foreign references check default drop alter add column rename to if begin commit rollback transaction savepoint release with recursive case when then else end cast collate pragma explain query plan returning conflict replace autoincrement integer text real blob numeric varchar boolean date over partition window rows range preceding following current row filter'.split(
    ' ',
  ),
);
const SQL_FN = new Set('count sum avg min max total group_concat coalesce ifnull nullif length lower upper substr trim round abs date time datetime julianday strftime printf instr replace random row_number rank dense_rank lag lead first_value last_value ntile iif'.split(' '));

type Rule = [RegExp, TokenKind | ((m: string, prev: Token | undefined) => TokenKind)];

const PY_RULES: Rule[] = [
  [/#[^\n]*/y, 'com'],
  [/(?:[rRbBuUfF]{1,2})?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$))/y, 'str'],
  [/(?:[rRbBuUfF]{1,2})?(?:"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/y, 'str'],
  [/@[A-Za-z_][\w.]*/y, 'dec'],
  [/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?j?)/y, 'num'],
  [
    /[A-Za-z_]\w*/y,
    (w, prev) => {
      if (prev && prev.kind === 'kw' && (prev.text === 'def' || prev.text === 'class')) return 'fn';
      if (PY_KW.has(w)) return 'kw';
      if (PY_BUILTIN.has(w)) return 'builtin';
      return 'plain';
    },
  ],
];

const TS_RULES: Rule[] = [
  [/\/\/[^\n]*/y, 'com'],
  [/\/\*[\s\S]*?(?:\*\/|$)/y, 'com'],
  [/`(?:\\[\s\S]|[^`\\])*`?/y, 'str'],
  [/"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/y, 'str'],
  [/@[A-Za-z_][\w.]*/y, 'dec'],
  [/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?)/y, 'num'],
  [
    /[A-Za-z_$][\w$]*/y,
    (w, prev) => {
      if (prev && prev.kind === 'kw' && (prev.text === 'function' || prev.text === 'class' || prev.text === 'interface' || prev.text === 'type' || prev.text === 'enum')) return 'fn';
      if (TS_KW.has(w)) return 'kw';
      if (TS_CONST.has(w)) return 'const';
      if (TS_TYPES.has(w)) return 'type';
      if (TS_BUILTIN.has(w)) return 'builtin';
      return 'plain';
    },
  ],
];

const SQL_RULES: Rule[] = [
  [/--[^\n]*/y, 'com'],
  [/\/\*[\s\S]*?(?:\*\/|$)/y, 'com'],
  [/'(?:''|[^'])*'?/y, 'str'],
  [/"(?:""|[^"])*"?/y, 'plain'],
  [/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y, 'num'],
  [
    /[A-Za-z_]\w*/y,
    (w) => {
      const l = w.toLowerCase();
      if (SQL_FN.has(l)) return 'fn';
      if (SQL_KW.has(l)) return 'kw';
      return 'plain';
    },
  ],
];

const RULES: Record<RunLang, Rule[]> = { python: PY_RULES, ts: TS_RULES, sql: SQL_RULES };

export function tokenize(code: string, lang: RunLang): Token[] {
  const rules = RULES[lang] ?? PY_RULES;
  const tokens: Token[] = [];
  let prevSignificant: Token | undefined;
  let plain = '';
  let i = 0;
  const flushPlain = () => {
    if (plain) tokens.push({ kind: 'plain', text: plain });
    plain = '';
  };
  outer: while (i < code.length) {
    for (const [re, kind] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m[0].length > 0) {
        const text = m[0];
        let k = typeof kind === 'function' ? kind(text, prevSignificant) : kind;
        // Python/TS: a plain name directly followed by "(" is a call → function color.
        if (k === 'plain' && /^[A-Za-z_$]/.test(text) && code[i + text.length] === '(' && lang !== 'sql') k = 'fn';
        if (k === 'plain') plain += text;
        else {
          flushPlain();
          tokens.push({ kind: k, text });
        }
        if (k !== 'com') prevSignificant = { kind: k, text };
        i += text.length;
        continue outer;
      }
    }
    const ch = code[i]!;
    plain += ch;
    if (!/\s/.test(ch)) prevSignificant = { kind: 'plain', text: ch };
    i++;
  }
  flushPlain();
  return tokens;
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]!);

/** Highlighted HTML (escaped). A trailing newline gets a space so the overlay keeps its height. */
export function highlightToHtml(code: string, lang: RunLang): string {
  const html = tokenize(code, lang)
    .map((t) => (t.kind === 'plain' ? escapeHtml(t.text) : `<span class="tok-${t.kind}">${escapeHtml(t.text)}</span>`))
    .join('');
  return code.endsWith('\n') || code === '' ? `${html} ` : html;
}
