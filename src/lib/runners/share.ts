/**
 * "Open in playground" hand-off: a cell's code travels in the URL fragment
 * (/playground/#open=<base64url JSON>), which never reaches a server and works offline.
 * Pure; owner: runners.
 */
import type { RunLang } from './types';

export interface SharedSnippet {
  lang: RunLang;
  code: string;
  /** File name to use in the playground. */
  name?: string;
  /** SQL seed database / Python setup module. */
  setup?: string;
  /** Where it came from (lesson id), shown to the learner. */
  from?: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeSnippet(s: SharedSnippet): string {
  return `open=${toBase64Url(new TextEncoder().encode(JSON.stringify(s)))}`;
}

/** Parses a location hash ("#open=…"); null when absent or malformed. */
export function decodeSnippet(hash: string): SharedSnippet | null {
  const m = /(?:^#?|&)open=([\w-]+)/.exec(hash);
  if (!m) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(m[1]!))) as Partial<SharedSnippet>;
    if (typeof data.code !== 'string' || !['python', 'sql', 'ts'].includes(String(data.lang))) return null;
    return {
      lang: data.lang as RunLang,
      code: data.code,
      name: typeof data.name === 'string' ? data.name : undefined,
      setup: typeof data.setup === 'string' ? data.setup : undefined,
      from: typeof data.from === 'string' ? data.from : undefined,
    };
  } catch {
    return null;
  }
}

export const EXT: Record<RunLang, string> = { python: 'py', sql: 'sql', ts: 'ts' };

export function langOfFile(name: string): RunLang | null {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'py') return 'python';
  if (ext === 'sql') return 'sql';
  if (ext === 'ts' || ext === 'js' || ext === 'mts' || ext === 'mjs') return 'ts';
  return null;
}

/** A safe file name for a cell title ("Two names" → "two_names.py"). */
export function fileNameFor(title: string | undefined, lang: RunLang): string {
  const ext = EXT[lang];
  if (title && langOfFile(title) === lang && /^[\w.-]+$/.test(title)) return title;
  const base = (title ?? '')
    .toLowerCase()
    .replace(/\.[a-z]+$/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${base || (lang === 'python' ? 'main' : lang === 'sql' ? 'query' : 'main')}.${ext}`;
}
