/**
 * A compact, Node-like `util.inspect` for the TypeScript runner's console, so `console.log`
 * output in the browser looks like what `node file.js` prints for common values:
 *   [ 1, 2, 3 ]   { a: 1, b: 'x' }   Map(1) { 'k' => 1 }   Set(2) { 1, 2 }   [Function: f]
 * Long collections break onto several lines (Node's 72-character rule); Node's column
 * grouping of long number arrays is not reproduced. Pure; owner: runners.
 */

const IDENT = /^[A-Za-z_$][\w$]*$/;
const BREAK = 72;

function quote(s: string): string {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(new RegExp(q, 'g'), `\\${q}`) + q;
}

function wrap(open: string, items: string[], close: string, indent: string): string {
  if (!items.length) return `${open}${close}`.replace(/ +/g, ' ').replace('{ }', '{}').replace('[ ]', '[]');
  const flat = `${open} ${items.join(', ')} ${close}`;
  if (flat.length <= BREAK && !items.some((i) => i.includes('\n'))) return flat;
  const inner = indent + '  ';
  return `${open}\n${items.map((i) => inner + i.replace(/\n/g, `\n${inner}`)).join(',\n')}\n${indent}${close}`;
}

export function inspect(value: unknown, opts: { depth?: number } = {}): string {
  const maxDepth = opts.depth ?? 2;
  const seen = new Set<unknown>();

  function fmt(v: unknown, depth: number, top: boolean): string {
    if (typeof v === 'string') return top ? v : quote(v);
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return `${v}n`;
    if (v === undefined || v === null || typeof v === 'boolean') return String(v);
    if (typeof v === 'symbol') return v.toString();
    if (typeof v === 'function') {
      const src = Function.prototype.toString.call(v);
      if (src.startsWith('class')) return `[class ${v.name || '(anonymous)'}]`;
      return v.name ? `[Function: ${v.name}]` : '[Function (anonymous)]';
    }
    const o = v as object;
    if (seen.has(o)) return '[Circular]';
    const tag = Object.prototype.toString.call(o).slice(8, -1);
    // Tags instead of instanceof, so values from another realm (Node's vm) format the same.
    if (tag === 'Date') return Number.isNaN((o as Date).getTime()) ? 'Invalid Date' : (o as Date).toISOString();
    if (tag === 'RegExp') return String(o);
    if (tag === 'Error') return `${(o as Error).name}: ${(o as Error).message}`;
    if (tag === 'Promise') return 'Promise { <pending> }';
    const nested = depth > maxDepth;
    seen.add(o);
    try {
      if (Array.isArray(o)) {
        if (nested) return '[Array]';
        const items = o.map((x) => fmt(x, depth + 1, false));
        const extra = Object.keys(o).filter((k) => !/^\d+$/.test(k));
        for (const k of extra) items.push(`${IDENT.test(k) ? k : quote(k)}: ${fmt((o as unknown as Record<string, unknown>)[k], depth + 1, false)}`);
        return wrap('[', items, ']', '');
      }
      if (tag === 'Map') {
        const map = o as Map<unknown, unknown>;
        if (nested) return '[Map]';
        return wrap(`Map(${map.size}) {`, [...map].map(([k, x]) => `${fmt(k, depth + 1, false)} => ${fmt(x, depth + 1, false)}`), '}', '');
      }
      if (tag === 'Set') {
        const set = o as Set<unknown>;
        if (nested) return '[Set]';
        return wrap(`Set(${set.size}) {`, [...set].map((x) => fmt(x, depth + 1, false)), '}', '');
      }
      if (/^(Ui|I)nt(8|16|32)Array$|^Float(32|64)Array$|^Uint8ClampedArray$|^Big(Ui|I)nt64Array$/.test(tag)) {
        const arr = Array.from(o as unknown as ArrayLike<number>);
        return wrap(`${o.constructor.name}(${arr.length}) [`, arr.map(String), ']', '');
      }
      const proto = Object.getPrototypeOf(o);
      const ctor = proto?.constructor as { name?: string } | undefined;
      const name = proto === null ? '[Object: null prototype]' : ctor && ctor.name && ctor.name !== 'Object' ? ctor.name : '';
      if (nested) return name ? `[${name}]` : '[Object]';
      const items = Object.keys(o).map((k) => `${IDENT.test(k) ? k : quote(k)}: ${fmt((o as Record<string, unknown>)[k], depth + 1, false)}`);
      return wrap(name ? `${name} {` : '{', items, '}', '');
    } finally {
      seen.delete(o);
    }
  }
  return fmt(value, 0, true);
}

/** console.log(...args) → one line, with printf-style %s %d %i %f %o %O %j %% like Node. */
export function formatLogArgs(args: unknown[]): string {
  if (!args.length) return '';
  const [first, ...rest] = args;
  let head: string;
  if (typeof first === 'string' && /%[sdifoOj%]/.test(first)) {
    head = first.replace(/%([sdifoOj%])/g, (m, c: string) => {
      if (c === '%') return '%';
      if (!rest.length) return m;
      const a = rest.shift();
      switch (c) {
        case 's':
          return typeof a === 'string' ? a : inspect(a, { depth: 1 });
        case 'd':
        case 'i':
          return typeof a === 'bigint' ? `${a}n` : String(c === 'i' ? Math.trunc(Number(a)) : Number(a));
        case 'f':
          return String(Number(a));
        case 'j':
          return JSON.stringify(a);
        default:
          return inspect(a, { depth: 4 });
      }
    });
  } else head = inspect(first);
  return [head, ...rest.map((a) => inspect(a))].join(' ');
}
