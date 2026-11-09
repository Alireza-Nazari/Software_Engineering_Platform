/**
 * Process lifecycle state machine (textbook five-state model plus the Unix zombie state).
 * Pure, unit tested. Owner: lab-sys.
 */

export type PState = 'new' | 'ready' | 'running' | 'blocked' | 'zombie' | 'terminated';
export type PEvent = 'admit' | 'dispatch' | 'preempt' | 'block' | 'wake' | 'exit' | 'reap';

export interface Transition {
  event: PEvent;
  from: PState;
  to: PState;
  /** Button text. */
  label: string;
  /** Who causes it. */
  actor: string;
  explain: string;
}

export const TRANSITIONS: Transition[] = [
  { event: 'admit', from: 'new', to: 'ready', label: 'Admit', actor: 'kernel', explain: 'fork() has copied the parent (copy-on-write) and exec() loaded the program. The kernel finishes building the process control block (PCB) and puts the process on the run queue.' },
  { event: 'dispatch', from: 'ready', to: 'running', label: 'Dispatch', actor: 'scheduler', explain: 'The scheduler picks this process for a CPU core and performs a context switch: it restores the saved registers, the program counter and the address space, then jumps back into user code.' },
  { event: 'preempt', from: 'running', to: 'ready', label: 'Timer interrupt', actor: 'hardware timer', explain: 'The time slice is used up. A timer interrupt enters the kernel, the registers are saved into the PCB and the process goes back to the run queue. It did nothing wrong; another process simply gets a turn.' },
  { event: 'block', from: 'running', to: 'blocked', label: 'Wait for I/O', actor: 'the process', explain: 'The process called read() on a socket or disk with no data ready (or sleep(), or waited on a lock). It cannot use the CPU, so the kernel parks it on a wait queue and runs someone else. Linux shows S (interruptible sleep) or D (uninterruptible, usually disk I/O).' },
  { event: 'wake', from: 'blocked', to: 'ready', label: 'I/O completes', actor: 'device interrupt', explain: 'The data arrived. The device raises an interrupt, the kernel wakes the process and moves it back to the run queue. It still has to wait for a CPU: ready, not running.' },
  { event: 'exit', from: 'running', to: 'zombie', label: 'exit(0)', actor: 'the process', explain: 'The process calls exit(). The kernel frees its memory, file descriptors and other resources, but keeps a tiny entry with the pid and exit status so the parent can read it. Until then it is a zombie (Z in ps).' },
  { event: 'reap', from: 'zombie', to: 'terminated', label: 'Parent calls wait()', actor: 'parent process', explain: 'The parent collects the exit status with wait() or waitpid() and the kernel removes the last trace of the process; its pid can be reused. If the parent had died first, init (pid 1) would adopt and reap the orphan.' },
];

export const STATE_INFO: Record<PState, { label: string; ps: string; meaning: string }> = {
  new: { label: 'New', ps: '—', meaning: 'Being created.' },
  ready: { label: 'Ready', ps: 'R', meaning: 'Runnable, waiting in the run queue for a CPU.' },
  running: { label: 'Running', ps: 'R', meaning: 'Executing instructions on a CPU core.' },
  blocked: { label: 'Blocked', ps: 'S / D', meaning: 'Sleeping until an event (I/O, timer, lock) happens.' },
  zombie: { label: 'Zombie', ps: 'Z', meaning: 'Finished; exit status kept until the parent reads it.' },
  terminated: { label: 'Terminated', ps: 'gone', meaning: 'Reaped. The pid is free again.' },
};

export function available(state: PState): Transition[] {
  return TRANSITIONS.filter((t) => t.from === state);
}

export function apply(state: PState, event: PEvent): PState | null {
  return TRANSITIONS.find((t) => t.from === state && t.event === event)?.to ?? null;
}

/** Why an event is not possible in a state (for disabled buttons). */
export function whyNot(state: PState, event: PEvent): string {
  const t = TRANSITIONS.find((x) => x.event === event)!;
  return `Only possible from ${STATE_INFO[t.from].label}; the process is ${STATE_INFO[state].label}.`;
}

export interface Counters {
  contextSwitches: number;
  preemptions: number;
  ioWaits: number;
}

export function countersOf(events: PEvent[]): Counters {
  return {
    contextSwitches: events.filter((e) => e === 'dispatch').length,
    preemptions: events.filter((e) => e === 'preempt').length,
    ioWaits: events.filter((e) => e === 'block').length,
  };
}

/** A typical life: some CPU, an I/O wait, preemption, then exit and reap. */
export const TYPICAL_LIFE: PEvent[] = ['admit', 'dispatch', 'block', 'wake', 'dispatch', 'preempt', 'dispatch', 'exit', 'reap'];

export function replay(events: PEvent[], start: PState = 'new'): PState {
  return events.reduce<PState>((s, e) => {
    const n = apply(s, e);
    if (!n) throw new Error(`Invalid event ${e} in state ${s}`);
    return n;
  }, start);
}
