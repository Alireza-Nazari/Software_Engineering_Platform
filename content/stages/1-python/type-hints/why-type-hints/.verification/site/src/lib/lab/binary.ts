/**
 * Number representation: unsigned and two's-complement integers (8/16/32 bits), base
 * conversion with traced repeated division, and IEEE 754 single precision. Pure. Owner: lab-ds.
 */
import type { Frame, Op } from './trace';

export type Width = 8 | 16 | 32;
export type Base = 2 | 8 | 10 | 16;

/** Bits are stored MSB first. */
export interface IntState {
  width: Width;
  signed: boolean;
  bits: number[];
  /** Remainders collected by the division trace (LSB first). */
  remainders: number[];
  quotient: number | null;
}

export function bitsOf(value: number, width: Width): number[] {
  const u = toUnsigned(value, width);
  return Array.from({ length: width }, (_, i) => Math.floor(u / 2 ** (width - 1 - i)) % 2);
}

export function toUnsigned(value: number, width: Width): number {
  const mod = 2 ** width;
  return ((Math.trunc(value) % mod) + mod) % mod;
}

export function unsignedOf(bits: number[]): number {
  return bits.reduce((acc, b) => acc * 2 + b, 0);
}

export function signedOf(bits: number[]): number {
  const u = unsignedOf(bits);
  return bits[0] ? u - 2 ** bits.length : u;
}

export function range(width: Width, signed: boolean): [number, number] {
  return signed ? [-(2 ** (width - 1)), 2 ** (width - 1) - 1] : [0, 2 ** width - 1];
}

export function toBase(u: number, base: Base, width: Width): string {
  if (base === 10) return String(u);
  const digits = base === 2 ? width : base === 16 ? width / 4 : Math.ceil(width / 3);
  return u.toString(base).toUpperCase().padStart(digits, '0');
}

/** Parse text in a base; accepts 0b/0o/0x prefixes, underscores and spaces. */
export function parseIn(text: string, base: Base): { value?: number; error?: string } {
  let t = text.trim().replace(/[_\s]/g, '').toLowerCase();
  let neg = false;
  if (t.startsWith('-')) {
    neg = true;
    t = t.slice(1);
  }
  const pre: Record<string, Base> = { '0b': 2, '0o': 8, '0x': 16 };
  let b = base;
  const p = t.slice(0, 2);
  if (pre[p]) {
    b = pre[p]!;
    t = t.slice(2);
  }
  const valid: Record<Base, RegExp> = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/ };
  if (!t) return { error: 'Type a number first.' };
  if (!valid[b].test(t)) return { error: `"${text.trim()}" is not a valid base-${b} number.` };
  if (t.length > 40) return { error: 'That number is too long for 32 bits.' };
  const v = parseInt(t, b);
  return { value: neg ? -v : v };
}

export function fits(v: number, width: Width, signed: boolean): boolean {
  const [lo, hi] = range(width, signed);
  return v >= lo && v <= hi;
}

export function intState(value: number, width: Width, signed: boolean): IntState {
  return { width, signed, bits: bitsOf(value, width), remainders: [], quotient: null };
}

/** Trace decimal → binary by repeated division by 2 (on the unsigned pattern). */
export function divisionTrace(value: number, width: Width, signed: boolean): Op<IntState> {
  const target = bitsOf(value, width);
  const u = unsignedOf(target);
  const frames: Frame<IntState>[] = [];
  const base: IntState = { width, signed, bits: Array.from({ length: width }, () => 0), remainders: [], quotient: u };
  frames.push({
    state: base,
    title: value < 0 ? `${value} is negative: in ${width}-bit two's complement it is stored as the unsigned pattern ${u} (= 2^${width} + ${value}). Convert ${u}.` : `Convert ${u} to binary by dividing by 2 repeatedly.`,
    detail: 'Each remainder is the next bit, from least significant (rightmost) to most significant.',
  });
  let q = u;
  const rems: number[] = [];
  const bits = Array.from({ length: width }, () => 0);
  let i = 0;
  while (q > 0 && i < width) {
    const r = q % 2;
    const nq = Math.floor(q / 2);
    rems.push(r);
    bits[width - 1 - i] = r;
    frames.push({
      state: { width, signed, bits: [...bits], remainders: [...rems], quotient: nq },
      title: `${q} ÷ 2 = ${nq} remainder ${r}: bit ${i} is ${r}.`,
      marks: { [width - 1 - i]: 'new' },
    });
    q = nq;
    i++;
  }
  frames.push({
    state: { width, signed, bits: target, remainders: rems, quotient: 0 },
    title: `Quotient reached 0. Read the remainders bottom-up: ${toBase(u, 2, width)}${i < width ? ` (padded with ${width - i} leading zeros)` : ''}.`,
    detail: `Check: ${target
      .map((b, k) => (b ? `2^${width - 1 - k}` : ''))
      .filter(Boolean)
      .join(' + ') || '0'} = ${u}.`,
    tone: 'success',
  });
  return { label: `to binary ${value}`, frames };
}

/** Trace negation in two's complement: invert every bit, then add 1. */
export function negateTrace(st: IntState): Op<IntState> {
  const w = st.width;
  const v = signedOf(st.bits);
  const frames: Frame<IntState>[] = [{ state: { ...st, remainders: [], quotient: null }, title: `Negate ${v}: invert every bit, then add 1.`, detail: "That is the whole trick of two's complement: the same adder handles subtraction, and there is only one zero." }];
  const inv = st.bits.map((b) => 1 - b);
  frames.push({ state: { ...st, bits: inv, remainders: [], quotient: null }, title: `Invert: ${inv.join('')} (this is ${signedOf(inv)}, the ones' complement).`, marks: Object.fromEntries(inv.map((_, i) => [i, 'active' as const])) });
  const out = [...inv];
  let carry = 1;
  for (let i = w - 1; i >= 0 && carry; i--) {
    const sum = out[i]! + carry;
    out[i] = sum % 2;
    carry = sum >> 1;
    frames.push({ state: { ...st, bits: [...out], remainders: [], quotient: null }, title: `Add 1 at bit ${w - 1 - i}: ${sum === 2 ? '1 + 1 = 10, write 0, carry 1' : 'write 1, no carry'}.`, marks: { [i]: 'new' } });
  }
  const nv = signedOf(out);
  frames.push({
    state: { ...st, bits: out, signed: true, remainders: [], quotient: null },
    title: v === -(2 ** (w - 1)) ? `Result ${nv}: the most negative value has no positive partner in ${w} bits, so negating it overflows back to itself.` : `Result: ${out.join('')} = ${nv}.`,
    tone: v === -(2 ** (w - 1)) ? 'warning' : 'success',
  });
  return { label: `negate ${v}`, frames };
}

/* ------------------------------------------------------------- IEEE 754 */

export interface FloatParts {
  bits: number[]; // 32, MSB first
  sign: number;
  exponent: number; // raw 0..255
  mantissa: number; // raw 23-bit
  kind: 'zero' | 'subnormal' | 'normal' | 'infinity' | 'nan';
  stored: number; // exact value of the float32
}

export function float32Parts(x: number): FloatParts {
  const buf = new DataView(new ArrayBuffer(4));
  buf.setFloat32(0, x);
  const u = buf.getUint32(0);
  const bits = Array.from({ length: 32 }, (_, i) => (u >>> (31 - i)) & 1);
  const sign = bits[0]!;
  const exponent = (u >>> 23) & 0xff;
  const mantissa = u & 0x7fffff;
  const kind = exponent === 255 ? (mantissa ? 'nan' : 'infinity') : exponent === 0 ? (mantissa ? 'subnormal' : 'zero') : 'normal';
  return { bits, sign, exponent, mantissa, kind, stored: buf.getFloat32(0) };
}

export function float32FromBits(bits: number[]): number {
  const buf = new DataView(new ArrayBuffer(4));
  buf.setUint32(0, bits.reduce((a, b) => a * 2 + b, 0) >>> 0);
  return buf.getFloat32(0);
}

/** Shortest decimal that round-trips through float32 and the exact binary expansion's first digits. */
export function describeFloat(p: FloatParts): string {
  if (p.kind === 'nan') return 'NaN: exponent all ones, mantissa non-zero.';
  if (p.kind === 'infinity') return `${p.sign ? '−' : '+'}∞: exponent all ones, mantissa zero.`;
  if (p.kind === 'zero') return `${p.sign ? '−' : '+'}0: exponent and mantissa all zero (IEEE 754 has two zeros).`;
  const frac = p.mantissa / 2 ** 23;
  if (p.kind === 'subnormal') return `(−1)^${p.sign} × 0.${frac.toString(2).slice(2) || '0'}₂ × 2^−126 (subnormal: no hidden 1).`;
  return `(−1)^${p.sign} × 1.${p.mantissa.toString(2).padStart(23, '0').replace(/0+$/, '') || '0'}₂ × 2^(${p.exponent} − 127 = ${p.exponent - 127})`;
}
