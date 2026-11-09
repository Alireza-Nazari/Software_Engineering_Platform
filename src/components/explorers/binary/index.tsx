/**
 * Number converter: binary / octal / decimal / hex, unsigned and two's complement at 8, 16 and
 * 32 bits with clickable bits, traced conversion and negation, and IEEE 754 single precision.
 * Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { describeFloat, divisionTrace, float32FromBits, float32Parts, fits, intState, negateTrace, parseIn, range, signedOf, toBase, unsignedOf, type Base, type IntState, type Width } from '../../../lib/lab/binary';
import type { Frame, Mark, Op } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, ErrorText, Field, History, KeyboardHint, LabRoot, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'binary',
  title: 'Binary, hex, two’s complement and IEEE 754',
  summary: 'Convert between bases, flip individual bits, watch repeated division and two’s-complement negation step by step, and take a float32 apart into sign, exponent and mantissa.',
  category: 'systems',
  stage: 3,
  lessons: ['s3/number-representation/positional-number-systems', 's3/number-representation/bits-bytes-words', 's3/number-representation/signed-integers-twos-complement', 's3/number-representation/overflow-and-fixed-width-types', 's3/number-representation/ieee-754-anatomy', 's3/number-representation/float-special-values-and-rounding', 's3/number-representation-and-hardware/binary-part-1'],
  tags: ['binary', 'hexadecimal', "two's complement", 'IEEE 754', 'float', 'bits'],
  height: 620,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  mode: 'int' | 'float';
  value: number;
  width: Width;
  signed: boolean;
}

interface BinState {
  mode: 'int' | 'float';
  int: IntState;
  fbits: number[];
  typed: string | null;
}

const BASES: { value: '10' | '2' | '16' | '8'; label: string }[] = [
  { value: '10', label: 'Dec' },
  { value: '2', label: 'Bin' },
  { value: '16', label: 'Hex' },
  { value: '8', label: 'Oct' },
];

function wrap(op: Op<IntState>, cur: BinState): Op<BinState> {
  return { label: op.label, frames: op.frames.map((f): Frame<BinState> => ({ ...f, state: { ...cur, mode: 'int', int: f.state } })) };
}

function floatSteps(cur: BinState, x: number, typed: string): Op<BinState> {
  const p = float32Parts(x);
  const st = (bits: number[]): BinState => ({ ...cur, mode: 'float', fbits: bits, typed });
  const all = p.bits;
  const mask = (_from: number, to: number) => all.map((b, i) => (i < to ? b : 0));
  const frames: Frame<BinState>[] = [
    { state: st(all.map(() => 0)), title: `Encode ${typed} as a 32-bit IEEE 754 float: 1 sign bit, 8 exponent bits, 23 mantissa bits.` },
    { state: st(mask(0, 1)), title: `Sign bit = ${p.sign} (${p.sign ? 'negative' : 'positive'}).`, marks: { 0: 'active' } },
  ];
  if (p.kind === 'normal') {
    const e = p.exponent - 127;
    frames.push({ state: st(mask(0, 9)), title: `Normalize: |x| = 1.f × 2^${e}. Store the exponent with a bias of 127: ${e} + 127 = ${p.exponent} = ${p.exponent.toString(2).padStart(8, '0')}.`, marks: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, 'active' as Mark])) });
    frames.push({
      state: st(all),
      title: `Mantissa: the 23 bits after the leading 1 (which is implied, not stored).`,
      detail: p.stored === x ? 'This value is exactly representable.' : `${typed} has no finite binary expansion that fits, so it is rounded to the nearest float32: ${p.stored.toPrecision(17)}.`,
      marks: Object.fromEntries(Array.from({ length: 23 }, (_, i) => [i + 9, 'active' as Mark])),
    });
  } else {
    frames.push({ state: st(all), title: describeFloat(p) });
  }
  frames.push({ state: st(all), title: `Stored value: ${Number.isNaN(p.stored) ? 'NaN' : p.stored}${p.kind === 'normal' && p.stored !== x ? `, error ${Math.abs(p.stored - x).toExponential(2)}` : ''}.`, detail: describeFloat(p), tone: p.stored === x || Number.isNaN(x) ? 'success' : 'warning' });
  return { label: `float ${typed}`, frames };
}

/** Split indices 0..n-1 at the given cut points (bytes, or float fields). */
function chunk(n: number, cuts: number[]): number[][] {
  const edges = [0, ...cuts.filter((c) => c < n), n];
  return edges.slice(1).map((e, k) => Array.from({ length: e - edges[k]! }, (_, j) => edges[k]! + j));
}

export default function BinaryExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const width0: Width = [8, 16, 32].includes(Number(initial.width)) ? (Number(initial.width) as Width) : 8;
  const signed0 = initial.signed !== false;
  const start = useMemo<BinState>(() => ({ mode: initial.mode === 'float' ? 'float' : 'int', int: intState(Number(initial.value ?? -6), width0, signed0), fbits: float32Parts(0.1).bits, typed: '0.1' }), []);
  const trace = useTrace<BinState>(start, 'Every value in memory is a fixed number of bits.', 'Click any bit to flip it. The same bit pattern means different numbers depending on how you read it: unsigned, two’s complement, or a float.');
  const s = trace.frame.state;
  const c = trace.committed;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [text, setText] = useState(String(initial.value ?? -6));
  const [base, setBase] = useState<Base>(10);
  const [ftext, setFtext] = useState('0.1');
  const [err, setErr] = useState<string | null>(null);

  const int = s.int;
  const u = unsignedOf(int.bits);
  const sv = signedOf(int.bits);
  const [lo, hi] = range(int.width, int.signed);

  const convert = () => {
    const r = parseIn(text, base);
    if (r.error) return setErr(r.error);
    const v = r.value!;
    if (!fits(v, c.int.width, c.int.signed) && !(c.int.signed && fits(v, c.int.width, false))) {
      const [a, b] = range(c.int.width, c.int.signed);
      return setErr(`${v} does not fit in ${c.int.width} ${c.int.signed ? 'signed' : 'unsigned'} bits (${a} to ${b}). In C it would wrap around; Python ints never overflow.`);
    }
    if (v < 0 && !c.int.signed) return setErr(`Unsigned integers cannot be negative. Tick “Signed” to use two’s complement.`);
    setErr(null);
    trace.run(wrap(divisionTrace(v, c.int.width, c.int.signed), c));
  };
  const flipInt = (i: number) => {
    const bits = [...c.int.bits];
    bits[i] = 1 - bits[i]!;
    const place = c.int.width - 1 - i;
    trace.reset({ ...c, int: { ...c.int, bits, remainders: [], quotient: null } }, `Flip bit ${place} (place value ${i === 0 && c.int.signed ? `−2^${place}` : `2^${place}`}).`, i === 0 && c.int.signed ? 'In two’s complement the top bit weighs −2^(n−1), which is why setting it makes the number negative.' : undefined);
  };
  const flipFloat = (i: number) => {
    const bits = [...c.fbits];
    bits[i] = 1 - bits[i]!;
    const v = float32FromBits(bits);
    trace.reset({ ...c, fbits: bits, typed: String(v) }, `Flip ${i === 0 ? 'the sign bit' : i <= 8 ? `exponent bit ${8 - i}` : `mantissa bit ${31 - i}`}: the value is now ${v}.`, describeFloat(float32Parts(v)));
  };
  const encodeFloat = () => {
    const t = ftext.trim().toLowerCase();
    const x = t === 'nan' ? NaN : t === 'inf' || t === 'infinity' ? Infinity : t === '-inf' || t === '-infinity' ? -Infinity : Number(t);
    if (t === '' || (Number.isNaN(x) && t !== 'nan')) return setErr('Type a decimal number such as 0.1, -2.5, 1e-40, inf or nan.');
    setErr(null);
    trace.run(floatSteps(c, x, ftext.trim()));
  };

  const fp = float32Parts(float32FromBits(s.fbits));

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <Segmented
          label="Representation"
          value={c.mode}
          options={[
            { value: 'int', label: 'Integer' },
            { value: 'float', label: 'IEEE 754 float' },
          ]}
          onChange={(m) => {
            setErr(null);
            trace.reset({ ...c, mode: m }, m === 'int' ? 'Integers: a fixed number of bits, read as unsigned or two’s complement.' : 'IEEE 754 single precision (float32): sign, exponent, mantissa.', m === 'float' ? 'Python’s float is the 64-bit version (1 + 11 + 52 bits). The idea is identical; 32 bits keep the drawing readable.' : undefined);
          }}
        />
        {c.mode === 'int' ? (
          <>
            <ToolGroup label="Convert">
              <Field label="Value" value={text} onChange={setText} onEnter={convert} width="md" autoCapitalize="none" />
              <Segmented label="Typed in" value={String(base) as '10'} options={BASES} onChange={(b) => setBase(Number(b) as Base)} />
              <button type="button" className="btn btn-primary btn-sm" onClick={convert}>
                Convert
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(wrap(negateTrace({ ...c.int, signed: true }), { ...c, int: { ...c.int, signed: true } }))}>
                Negate
              </button>
            </ToolGroup>
            <ToolGroup label="Format">
              <Segmented
                label="Width"
                value={String(c.int.width) as '8'}
                options={[
                  { value: '8', label: '8' },
                  { value: '16', label: '16' },
                  { value: '32', label: '32' },
                ]}
                onChange={(w) => {
                  const wd = Number(w) as Width;
                  const v = c.int.signed ? signedOf(c.int.bits) : unsignedOf(c.int.bits);
                  trace.reset({ ...c, int: intState(fits(v, wd, c.int.signed) ? v : 0, wd, c.int.signed) }, `${wd}-bit integers: ${range(wd, c.int.signed).join(' to ')}.`, c.int.signed ? 'Widening a negative number copies the sign bit into the new high bits (sign extension).' : undefined);
                }}
              />
              <label className="lab-check">
                <input type="checkbox" checked={c.int.signed} onChange={(e) => trace.reset({ ...c, int: { ...c.int, signed: e.target.checked } }, e.target.checked ? 'Read as two’s complement (signed).' : 'Read as unsigned.', 'The bits did not change; only their interpretation did.')} />
                Signed
              </label>
            </ToolGroup>
          </>
        ) : (
          <ToolGroup label="Encode">
            <Field label="Decimal value" value={ftext} onChange={setFtext} onEnter={encodeFloat} width="md" autoCapitalize="none" />
            <button type="button" className="btn btn-primary btn-sm" onClick={encodeFloat}>
              Encode
            </button>
            {['0.1', '-2.5', '1e-40', 'inf', 'nan'].map((x) => (
              <button key={x} type="button" className="btn btn-ghost btn-sm" onClick={() => {
                setFtext(x);
                setErr(null);
                const v = x === 'nan' ? NaN : x === 'inf' ? Infinity : Number(x);
                trace.run(floatSteps(c, v, x));
              }}>
                {x}
              </button>
            ))}
          </ToolGroup>
        )}
      </Toolbar>
      <ErrorText message={err} />
      {s.mode === 'int' ? (
        <>
          <Stats
            items={[
              { label: 'unsigned', value: u },
              { label: 'signed', value: sv, hint: "Two's complement reading" },
              { label: 'hex', value: `0x${toBase(u, 16, int.width)}` },
              { label: 'octal', value: `0o${u.toString(8)}` },
              { label: 'range', value: `${lo} … ${hi}` },
            ]}
          />
          <Canvas label="Bits" minHeight={150}>
            <div className="bin-bits" role="group" aria-label={`${int.width} bits, most significant first: ${int.bits.join('')}`}>
              {chunk(int.bits.length, [8, 16, 24]).map((idx) => (
              <ol key={idx[0]} className="bin-group">
              {idx.map((i) => {
                const b = int.bits[i]!;
                const place = int.width - 1 - i;
                return (
                  <li key={i} className="bin-bit-wrap">
                    <button type="button" className="lab-cell bin-bit" aria-pressed={b === 1} aria-label={`Bit ${place}, place value ${i === 0 && int.signed ? '−' : ''}2 to the ${place}, currently ${b}`} data-mark={marks[i] ?? (b ? 'path' : undefined)} data-sign={i === 0 && int.signed ? 'true' : undefined} onClick={() => flipInt(i)}>
                      {b}
                    </button>
                    <span className="bin-place" aria-hidden="true">
                      {place}
                    </span>
                  </li>
                );
              })}
              </ol>
              ))}
            </div>
            {int.quotient !== null && int.remainders.length > 0 && (
              <p className="hint bin-rem">
                Remainders (LSB first): <span className="font-mono">{int.remainders.join(' ')}</span> · quotient <span className="font-mono">{int.quotient}</span>
              </p>
            )}
          </Canvas>
        </>
      ) : (
        <>
          <Stats
            items={[
              { label: 'stored value', value: Number.isNaN(fp.stored) ? 'NaN' : String(fp.stored) },
              { label: 'sign', value: fp.sign },
              { label: 'exponent', value: `${fp.exponent}${fp.kind === 'normal' ? ` (2^${fp.exponent - 127})` : ''}` },
              { label: 'kind', value: fp.kind },
            ]}
          />
          <Canvas label="Float32 bits" minHeight={150}>
            <div className="bin-bits bin-float" role="group" aria-label={`float32 bits: sign ${fp.bits[0]}, exponent ${fp.bits.slice(1, 9).join('')}, mantissa ${fp.bits.slice(9).join('')}`}>
              {chunk(32, [1, 9, 17, 25]).map((idx) => (
              <ol key={idx[0]} className="bin-group">
              {idx.map((i) => { const b = s.fbits[i]!; return (
                <li key={i} className="bin-bit-wrap" data-field={i === 0 ? 'sign' : i <= 8 ? 'exp' : 'man'}>
                  <button type="button" className="lab-cell bin-bit" aria-pressed={b === 1} aria-label={`${i === 0 ? 'Sign bit' : i <= 8 ? `Exponent bit ${8 - i}` : `Mantissa bit ${31 - i}`}, currently ${b}`} data-mark={marks[i]} onClick={() => flipFloat(i)}>
                    {b}
                  </button>
                </li>
              ); })}
              </ol>
              ))}
            </div>
            <ul className="bin-fields" aria-hidden="true">
              <li data-field="sign">sign (1)</li>
              <li data-field="exp">exponent (8, bias 127)</li>
              <li data-field="man">mantissa (23)</li>
            </ul>
            <p className="hint bin-rem font-mono">{describeFloat(fp)}</p>
          </Canvas>
        </>
      )}
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <About>
        <p>
          A bit pattern has no meaning until you choose an interpretation. Read 8 bits <code>11111010</code> as unsigned and it is 250; as two’s complement it is −6, because the top bit weighs −128. Hex is shorthand: each hex digit is exactly four bits.
        </p>
        <p>
          Python’s <code>int</code> has no fixed width and never overflows, but fixed widths appear everywhere else: <code>struct</code>, NumPy, network protocols, C. Python’s <code>float</code> is IEEE 754 double precision, which is why <code>0.1 + 0.2 != 0.3</code>: 0.1 has no exact binary
          representation.
        </p>
      </About>
    </LabRoot>
  );
}
