/**
 * Race-condition model: two threads run `counter += 1` as separate LOAD / ADD / STORE steps,
 * optionally protected by a mutex or replaced by an atomic fetch-and-add. The learner picks
 * the interleaving. Pure and deterministic. Owner: lab-sys.
 */

export type ThreadId = 'A' | 'B';
export type Mode = 'unsafe' | 'lock' | 'atomic';
export type Op = 'ACQUIRE' | 'LOAD' | 'ADD' | 'STORE' | 'RELEASE' | 'FETCH_ADD';

export interface Instr {
  op: Op;
  text: string;
}

export interface ThreadState {
  pc: number;
  reg: number | null;
}

export interface SimState {
  mode: Mode;
  increments: number;
  counter: number;
  lock: ThreadId | null;
  threads: Record<ThreadId, ThreadState>;
  /** Executed steps, in order. */
  trace: TraceEntry[];
}

export interface TraceEntry {
  thread: ThreadId;
  text: string;
  /** Counter value after the step. */
  counter: number;
  blocked?: boolean;
}

export function program(mode: Mode, increments: number): Instr[] {
  const one: Instr[] =
    mode === 'atomic'
      ? [{ op: 'FETCH_ADD', text: 'fetch_add(counter, 1)' }]
      : [
          ...(mode === 'lock' ? [{ op: 'ACQUIRE' as const, text: 'lock.acquire()' }] : []),
          { op: 'LOAD', text: 'reg = counter' },
          { op: 'ADD', text: 'reg = reg + 1' },
          { op: 'STORE', text: 'counter = reg' },
          ...(mode === 'lock' ? [{ op: 'RELEASE' as const, text: 'lock.release()' }] : []),
        ];
  return Array.from({ length: increments }, () => one).flat();
}

export function initial(mode: Mode, increments: number): SimState {
  return { mode, increments, counter: 0, lock: null, threads: { A: { pc: 0, reg: null }, B: { pc: 0, reg: null } }, trace: [] };
}

export function isDone(s: SimState, t: ThreadId): boolean {
  return s.threads[t].pc >= program(s.mode, s.increments).length;
}

export function allDone(s: SimState): boolean {
  return isDone(s, 'A') && isDone(s, 'B');
}

/** True if thread t would block on the lock if stepped now. */
export function wouldBlock(s: SimState, t: ThreadId): boolean {
  const ins = program(s.mode, s.increments)[s.threads[t].pc];
  return ins?.op === 'ACQUIRE' && s.lock !== null && s.lock !== t;
}

/** Execute one instruction of thread t. Blocking on the lock records a "blocked" entry and does not advance. */
export function step(s: SimState, t: ThreadId): SimState {
  const prog = program(s.mode, s.increments);
  const th = s.threads[t];
  const ins = prog[th.pc];
  if (!ins) return s;
  let counter = s.counter;
  let lock = s.lock;
  let reg = th.reg;
  let pc = th.pc + 1;
  let text = ins.text;
  let blocked = false;
  switch (ins.op) {
    case 'ACQUIRE':
      if (lock !== null && lock !== t) {
        blocked = true;
        pc = th.pc;
        text = `lock.acquire() blocks: held by ${lock}`;
      } else {
        lock = t;
        text = 'lock.acquire() → got the lock';
      }
      break;
    case 'RELEASE':
      lock = null;
      break;
    case 'LOAD':
      reg = counter;
      text = `reg = counter → ${reg}`;
      break;
    case 'ADD':
      reg = (reg ?? 0) + 1;
      text = `reg = reg + 1 → ${reg}`;
      break;
    case 'STORE':
      counter = reg ?? 0;
      text = `counter = reg → ${counter}`;
      break;
    case 'FETCH_ADD':
      reg = counter;
      counter = counter + 1;
      text = `fetch_add → read ${reg}, wrote ${counter} in one indivisible step`;
      break;
  }
  return {
    ...s,
    counter,
    lock,
    threads: { ...s.threads, [t]: { pc, reg } },
    trace: [...s.trace, { thread: t, text, counter, blocked }],
  };
}

/** Run a whole schedule (list of thread ids). Steps of finished threads are ignored. */
export function run(mode: Mode, increments: number, schedule: ThreadId[]): SimState {
  return schedule.reduce((s, t) => (isDone(s, t) ? s : step(s, t)), initial(mode, increments));
}

/** Run a schedule, then let the threads finish (A first, switching when one would block). */
export function runToEnd(mode: Mode, increments: number, schedule: ThreadId[]): SimState {
  let s = run(mode, increments, schedule);
  let guard = 0;
  while (!allDone(s) && guard++ < 500) {
    const t: ThreadId = !isDone(s, 'A') && !wouldBlock(s, 'A') ? 'A' : 'B';
    s = step(s, t);
  }
  return s;
}

/** The classic lost-update interleaving for one increment each. */
export const LOST_UPDATE: ThreadId[] = ['A', 'B', 'A', 'A', 'B', 'B'];

/** Interleave by alternating threads; with a lock the blocked thread spins until released. */
export function alternating(mode: Mode, increments: number): ThreadId[] {
  const out: ThreadId[] = [];
  let s = initial(mode, increments);
  let t: ThreadId = 'A';
  let guard = 0;
  while (!allDone(s) && guard++ < 500) {
    if (isDone(s, t) || wouldBlock(s, t)) t = t === 'A' ? 'B' : 'A';
    out.push(t);
    s = step(s, t);
    t = t === 'A' ? 'B' : 'A';
  }
  return out;
}
