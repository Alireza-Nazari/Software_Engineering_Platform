/**
 * Raft leader election (Ongaro & Ousterhout, "In Search of an Understandable Consensus
 * Algorithm", 2014), simulated as discrete events with a seeded random generator:
 * randomized election timeouts, RequestVote, votes, heartbeats (empty AppendEntries) and
 * stepping down on a higher term. Log replication and the log up-to-date check are omitted.
 * Pure: `tick` returns a new state. Owner: lab-sys.
 */

export type Role = 'follower' | 'candidate' | 'leader';

export interface RNode {
  id: number;
  role: Role;
  term: number;
  votedFor: number | null;
  votes: number[];
  /** Simulated time at which the election timer fires. */
  deadline: number;
  /** When the current timer was (re)started, for drawing progress. */
  timerStart: number;
  /** Next heartbeat time (leaders only). */
  nextBeat: number;
  up: boolean;
  leaderId: number | null;
}

export type MsgType = 'RequestVote' | 'Vote' | 'AppendEntries' | 'AppendResp';

export interface Msg {
  id: number;
  type: MsgType;
  from: number;
  to: number;
  term: number;
  granted?: boolean;
  sentAt: number;
  deliverAt: number;
}

export interface LogLine {
  t: number;
  text: string;
  tone?: 'accent' | 'success' | 'danger';
}

export interface RaftState {
  now: number;
  nodes: RNode[];
  msgs: Msg[];
  log: LogLine[];
  seed: number;
  nextMsg: number;
  /** term → leader id, for checking election safety. */
  leaders: Record<number, number[]>;
}

export const HEARTBEAT = 50;
export const TIMEOUT_MIN = 150;
export const TIMEOUT_MAX = 300;
export const NET_MIN = 8;
export const NET_MAX = 20;

function rand(s: RaftState): [number, RaftState] {
  let a = (s.seed + 0x6d2b79f5) >>> 0;
  const next = a;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  a = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [a, { ...s, seed: next }];
}

function between(s: RaftState, lo: number, hi: number): [number, RaftState] {
  const [r, s2] = rand(s);
  return [Math.round(lo + r * (hi - lo)), s2];
}

export function majority(n: number): number {
  return Math.floor(n / 2) + 1;
}

export function initRaft(n = 5, seed = 42): RaftState {
  let s: RaftState = { now: 0, nodes: [], msgs: [], log: [], seed, nextMsg: 1, leaders: {} };
  const nodes: RNode[] = [];
  for (let i = 1; i <= n; i++) {
    let d: number;
    [d, s] = between(s, TIMEOUT_MIN, TIMEOUT_MAX);
    nodes.push({ id: i, role: 'follower', term: 0, votedFor: null, votes: [], deadline: d, timerStart: 0, nextBeat: 0, up: true, leaderId: null });
  }
  return { ...s, nodes, log: [{ t: 0, text: `${n} servers start as followers in term 0 with random election timeouts (${TIMEOUT_MIN}–${TIMEOUT_MAX} ms).` }] };
}

function send(s: RaftState, m: Omit<Msg, 'id' | 'sentAt' | 'deliverAt'>): RaftState {
  let delay: number;
  [delay, s] = between(s, NET_MIN, NET_MAX);
  return { ...s, nextMsg: s.nextMsg + 1, msgs: [...s.msgs, { ...m, id: s.nextMsg, sentAt: s.now, deliverAt: s.now + delay }] };
}

function setNode(s: RaftState, id: number, patch: Partial<RNode>): RaftState {
  return { ...s, nodes: s.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) };
}

function node(s: RaftState, id: number): RNode {
  return s.nodes.find((n) => n.id === id)!;
}

function resetTimer(s: RaftState, id: number): RaftState {
  let d: number;
  [d, s] = between(s, TIMEOUT_MIN, TIMEOUT_MAX);
  return setNode(s, id, { deadline: s.now + d, timerStart: s.now });
}

function log(s: RaftState, text: string, tone?: LogLine['tone']): RaftState {
  return { ...s, log: [...s.log.slice(-60), { t: s.now, text, tone }] };
}

function stepDown(s: RaftState, id: number, term: number): RaftState {
  const n = node(s, id);
  if (n.role !== 'follower') s = log(s, `S${id} sees term ${term} > ${n.term} and steps down to follower.`);
  s = setNode(s, id, { role: 'follower', term, votedFor: null, votes: [] });
  return s;
}

function startElection(s: RaftState, id: number): RaftState {
  const n = node(s, id);
  const term = n.term + 1;
  s = setNode(s, id, { role: 'candidate', term, votedFor: id, votes: [id], leaderId: null });
  s = resetTimer(s, id);
  s = log(s, `S${id}'s election timer fires: it becomes a candidate for term ${term}, votes for itself and asks the others.`, 'accent');
  for (const o of s.nodes) if (o.id !== id) s = send(s, { type: 'RequestVote', from: id, to: o.id, term });
  return s;
}

function heartbeat(s: RaftState, id: number): RaftState {
  const n = node(s, id);
  for (const o of s.nodes) if (o.id !== id) s = send(s, { type: 'AppendEntries', from: id, to: o.id, term: n.term });
  return setNode(s, id, { nextBeat: s.now + HEARTBEAT });
}

function deliver(s: RaftState, m: Msg): RaftState {
  const me = node(s, m.to);
  if (!me.up) return s; // crashed servers drop everything
  if (m.term > me.term) s = stepDown(s, me.id, m.term);
  const cur = node(s, m.to);
  switch (m.type) {
    case 'RequestVote': {
      const grant = m.term === cur.term && (cur.votedFor === null || cur.votedFor === m.from);
      if (grant) {
        s = setNode(s, cur.id, { votedFor: m.from });
        s = resetTimer(s, cur.id);
      }
      return send(s, { type: 'Vote', from: cur.id, to: m.from, term: node(s, cur.id).term, granted: grant });
    }
    case 'Vote': {
      if (cur.role !== 'candidate' || m.term !== cur.term || !m.granted || cur.votes.includes(m.from)) return s;
      const votes = [...cur.votes, m.from];
      s = setNode(s, cur.id, { votes });
      if (votes.length >= majority(s.nodes.length)) {
        s = setNode(s, cur.id, { role: 'leader', leaderId: cur.id });
        s = { ...s, leaders: { ...s.leaders, [cur.term]: [...(s.leaders[cur.term] ?? []), cur.id] } };
        s = log(s, `S${cur.id} has ${votes.length} of ${s.nodes.length} votes, a majority: it is leader for term ${cur.term} and starts sending heartbeats.`, 'success');
        s = heartbeat(s, cur.id);
      }
      return s;
    }
    case 'AppendEntries': {
      if (m.term < cur.term) return send(s, { type: 'AppendResp', from: cur.id, to: m.from, term: cur.term });
      if (cur.role !== 'follower') s = log(s, `S${cur.id} hears a leader for term ${m.term} and returns to follower.`);
      s = setNode(s, cur.id, { role: 'follower', leaderId: m.from });
      s = resetTimer(s, cur.id);
      return send(s, { type: 'AppendResp', from: cur.id, to: m.from, term: node(s, cur.id).term });
    }
    case 'AppendResp':
      return s; // term handling above is all an election needs
  }
}

/** Advance simulated time by `dt` ms in 1 ms steps. */
export function tick(s0: RaftState, dt = 1): RaftState {
  let s = s0;
  for (let k = 0; k < dt; k++) {
    s = { ...s, now: s.now + 1 };
    const due = s.msgs.filter((m) => m.deliverAt <= s.now).sort((a, b) => a.deliverAt - b.deliverAt || a.id - b.id);
    if (due.length) {
      s = { ...s, msgs: s.msgs.filter((m) => m.deliverAt > s.now) };
      for (const m of due) s = deliver(s, m);
    }
    for (const n of s.nodes) {
      const cur = node(s, n.id);
      if (!cur.up) continue;
      if (cur.role === 'leader') {
        if (s.now >= cur.nextBeat) s = heartbeat(s, cur.id);
      } else if (s.now >= cur.deadline) s = startElection(s, cur.id);
    }
  }
  return s;
}

export function crash(s: RaftState, id: number): RaftState {
  const n = node(s, id);
  s = setNode(s, id, { up: false, role: 'follower', votes: [], leaderId: null });
  s = { ...s, msgs: s.msgs.filter((m) => m.from !== id) };
  return log(s, `S${id} crashes${n.role === 'leader' ? '. The cluster has no leader until a follower\'s timer fires' : ''}.`, 'danger');
}

export function restart(s: RaftState, id: number): RaftState {
  s = setNode(s, id, { up: true, role: 'follower', votes: [], leaderId: null });
  s = resetTimer(s, id);
  return log(s, `S${id} restarts as a follower. Its term and vote survived on disk (term ${node(s, id).term}).`);
}

/** Make one server's timer fire now (useful to provoke split votes). */
export function timeoutNow(s: RaftState, id: number): RaftState {
  return setNode(s, id, { deadline: s.now + 1 });
}

export function currentLeader(s: RaftState): RNode | undefined {
  const leaders = s.nodes.filter((n) => n.up && n.role === 'leader');
  return leaders.sort((a, b) => b.term - a.term)[0];
}
