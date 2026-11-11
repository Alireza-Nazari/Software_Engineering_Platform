/**
 * HTTP/1.1 request serializer (RFC 9112 message syntax) with byte-level output and teaching
 * warnings. Pure; uses only URL and TextEncoder (browser and Node). Owner: lab-sys.
 */

export const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const;
export type Method = (typeof METHODS)[number];

export interface HeaderRow {
  name: string;
  value: string;
}

export interface RequestInput {
  method: Method;
  url: string;
  headers: HeaderRow[];
  body: string;
}

export type PartKind = 'request-line' | 'header' | 'auto-header' | 'blank' | 'body';

export interface Part {
  kind: PartKind;
  /** Text without the trailing CRLF. */
  text: string;
  /** Whether a CRLF terminates this part. */
  crlf: boolean;
}

export interface Warning {
  level: 'error' | 'warning' | 'info';
  text: string;
}

export interface BuiltRequest {
  ok: boolean;
  parts: Part[];
  /** The exact bytes sent on the wire (before TLS, if https). */
  bytes: Uint8Array;
  headerBytes: number;
  bodyBytes: number;
  warnings: Warning[];
  host: string;
  port: number;
  target: string;
  secure: boolean;
}

/** RFC 9110 token characters for field names. */
const TOKEN_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function buildRequest(input: RequestInput): BuiltRequest {
  const warnings: Warning[] = [];
  let url: URL | null = null;
  try {
    url = new URL(input.url.trim());
  } catch {
    warnings.push({ level: 'error', text: 'The URL is not valid. Use an absolute URL such as https://example.com/path?q=1.' });
  }
  if (url && url.protocol !== 'http:' && url.protocol !== 'https:') {
    warnings.push({ level: 'error', text: `"${url.protocol}" is not an HTTP scheme. Use http: or https:.` });
    url = null;
  }
  const enc = new TextEncoder();
  if (!url) {
    return { ok: false, parts: [], bytes: new Uint8Array(), headerBytes: 0, bodyBytes: 0, warnings, host: '', port: 0, target: '', secure: false };
  }

  const secure = url.protocol === 'https:';
  const port = url.port ? Number(url.port) : secure ? 443 : 80;
  const target = `${url.pathname || '/'}${url.search}`;
  const hostHeader = url.host; // includes a non-default port
  const parts: Part[] = [];
  parts.push({ kind: 'request-line', text: `${input.method} ${target} HTTP/1.1`, crlf: true });

  const userNames = new Set(input.headers.filter((h) => h.name.trim()).map((h) => h.name.trim().toLowerCase()));
  if (!userNames.has('host')) parts.push({ kind: 'auto-header', text: `Host: ${hostHeader}`, crlf: true });

  for (const h of input.headers) {
    const name = h.name.trim();
    if (!name && !h.value) continue;
    if (!name) {
      warnings.push({ level: 'error', text: 'A header has a value but no name; it was left out.' });
      continue;
    }
    if (!TOKEN_RE.test(name)) {
      warnings.push({ level: 'error', text: `"${name}" is not a valid header name (no spaces, colons or special characters).` });
      continue;
    }
    if (/[\r\n]/.test(h.value)) {
      warnings.push({
        level: 'error',
        text: `The value of ${name} contains a line break. Sent raw, it would end the header early and let the rest be read as a new header: this is header injection (response splitting). Real clients reject it.`,
      });
    }
    // Show what a naive client would send so the injection is visible.
    const lines = h.value.split(/\r?\n/);
    lines.forEach((line, i) => parts.push({ kind: 'header', text: i === 0 ? `${name}: ${line.trim()}` : line, crlf: true }));
  }

  const bodyBytes = enc.encode(input.body).length;
  const hasBody = input.body.length > 0;
  if (hasBody) {
    if (!userNames.has('content-length') && !userNames.has('transfer-encoding')) {
      parts.push({ kind: 'auto-header', text: `Content-Length: ${bodyBytes}`, crlf: true });
    }
    if (!userNames.has('content-type')) {
      warnings.push({ level: 'warning', text: 'There is a body but no Content-Type, so the server has to guess how to parse it.' });
    }
    if (input.method === 'GET' || input.method === 'HEAD') {
      warnings.push({ level: 'warning', text: `A ${input.method} body has no defined meaning (RFC 9110); many servers and proxies drop it. Put parameters in the query string.` });
    }
  }
  const declared = input.headers.find((h) => h.name.trim().toLowerCase() === 'content-length');
  if (declared && Number(declared.value.trim()) !== bodyBytes) {
    warnings.push({ level: 'error', text: `Content-Length says ${declared.value.trim() || '(empty)'} but the body is ${bodyBytes} bytes. The server would wait for missing bytes or read the extra ones as the next request (request smuggling).` });
  }
  if (bodyBytes !== input.body.length) {
    warnings.push({ level: 'info', text: `The body has ${input.body.length} characters but ${bodyBytes} bytes: non-ASCII characters take 2–4 bytes in UTF-8, and Content-Length counts bytes.` });
  }

  parts.push({ kind: 'blank', text: '', crlf: true });
  if (hasBody) parts.push({ kind: 'body', text: input.body, crlf: false });

  if (secure) warnings.push({ level: 'info', text: `https: these bytes are encrypted by TLS before they reach TCP port ${port}. On the network an observer sees only the TLS records.` });

  const head = parts.filter((p) => p.kind !== 'body').map((p) => `${p.text}\r\n`).join('');
  const headerBytes = enc.encode(head).length;
  const bytes = enc.encode(head + (hasBody ? input.body : ''));
  return { ok: !warnings.some((w) => w.level === 'error'), parts, bytes, headerBytes, bodyBytes, warnings, host: url.hostname, port, target, secure };
}

export interface HexRow {
  offset: string;
  hex: string[];
  ascii: string;
}

/** Classic hex dump: 16 bytes per row, printable ASCII on the right, dots elsewhere. */
export function hexDump(bytes: Uint8Array, width = 16): HexRow[] {
  const rows: HexRow[] = [];
  for (let i = 0; i < bytes.length; i += width) {
    const chunk = Array.from(bytes.slice(i, i + width));
    rows.push({
      offset: i.toString(16).padStart(4, '0'),
      hex: chunk.map((b) => b.toString(16).padStart(2, '0')),
      ascii: chunk.map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join(''),
    });
  }
  return rows;
}

export interface Preset {
  id: string;
  label: string;
  input: RequestInput;
}

export const PRESETS: Preset[] = [
  {
    id: 'get',
    label: 'GET a page',
    input: {
      method: 'GET',
      url: 'https://example.com/search?q=tcp&page=2',
      headers: [
        { name: 'User-Agent', value: 'curl/8.7.1' },
        { name: 'Accept', value: 'text/html' },
      ],
      body: '',
    },
  },
  {
    id: 'post',
    label: 'POST JSON',
    input: {
      method: 'POST',
      url: 'http://api.example.com:8080/v1/orders',
      headers: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Accept', value: 'application/json' },
        { name: 'Authorization', value: 'Bearer <token>' },
      ],
      body: '{"item":"café","qty":2}',
    },
  },
  {
    id: 'inject',
    label: 'Header injection',
    input: {
      method: 'GET',
      url: 'http://example.com/',
      headers: [{ name: 'X-Name', value: 'alice\r\nX-Admin: true' }],
      body: '',
    },
  },
];
