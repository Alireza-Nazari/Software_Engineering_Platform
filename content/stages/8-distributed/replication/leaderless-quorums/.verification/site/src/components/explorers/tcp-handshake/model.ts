/**
 * TCP connection lifecycle model (RFC 9293): three-way handshake, one request/response
 * exchange and the four-segment close. Pure and deterministic so it can be unit tested.
 * Owner: lab-sys.
 */

export type TcpState = 'CLOSED' | 'LISTEN' | 'SYN_SENT' | 'SYN_RCVD' | 'ESTABLISHED' | 'FIN_WAIT_1' | 'FIN_WAIT_2' | 'CLOSE_WAIT' | 'LAST_ACK' | 'TIME_WAIT';

export type Side = 'client' | 'server';

export interface TcpSegment {
  from: Side;
  to: Side;
  flags: ('SYN' | 'ACK' | 'FIN' | 'PSH')[];
  seq: number;
  /** Present only when the ACK flag is set. */
  ack?: number;
  /** Payload bytes. */
  len: number;
  lost?: boolean;
}

export interface TcpFrame {
  /** null for the initial frame and for timer events. */
  segment: TcpSegment | null;
  /** A timer or local event instead of a segment. */
  event?: { side: Side; label: string };
  client: TcpState;
  server: TcpState;
  title: string;
  explain: string;
  phase: 'setup' | 'handshake' | 'data' | 'close';
}

export interface TcpOptions {
  clientIsn: number;
  serverIsn: number;
  /** Bytes the client sends (the request). */
  request: number;
  /** Bytes the server sends back (the response). */
  response: number;
  /** Drop the first SYN-ACK to show retransmission. */
  loseSynAck: boolean;
}

export const DEFAULT_TCP: TcpOptions = { clientIsn: 1_000, serverIsn: 5_000, request: 120, response: 900, loseSynAck: false };

const MOD = 2 ** 32;
/** Sequence-number arithmetic is modulo 2^32. */
export const seqAdd = (a: number, b: number) => (((a + b) % MOD) + MOD) % MOD;

export function flagsLabel(s: TcpSegment): string {
  const order = ['SYN', 'FIN', 'PSH', 'ACK'] as const;
  return order.filter((f) => s.flags.includes(f)).join(', ');
}

export function buildTcpFrames(opts: TcpOptions = DEFAULT_TCP): TcpFrame[] {
  const c = opts.clientIsn;
  const s = opts.serverIsn;
  const n = opts.request;
  const m = opts.response;
  const frames: TcpFrame[] = [];

  frames.push({
    segment: null,
    client: 'CLOSED',
    server: 'LISTEN',
    title: 'Before anything is sent',
    explain: 'The server has called listen() on its socket and waits in LISTEN. The client socket is CLOSED until the application calls connect(). Each side will pick a random initial sequence number (ISN) so stale segments from old connections cannot be mistaken for new data.',
    phase: 'setup',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['SYN'], seq: c, len: 0 },
    client: 'SYN_SENT',
    server: 'SYN_RCVD',
    title: '1 · Client sends SYN',
    explain: `connect() sends a segment with only the SYN flag and the client's ISN (${c}). It carries no data, but SYN consumes one sequence number, so the next client byte will be numbered ${seqAdd(c, 1)}. The server answers from SYN_RCVD.`,
    phase: 'handshake',
  });

  if (opts.loseSynAck) {
    frames.push({
      segment: { from: 'server', to: 'client', flags: ['SYN', 'ACK'], seq: s, ack: seqAdd(c, 1), len: 0, lost: true },
      client: 'SYN_SENT',
      server: 'SYN_RCVD',
      title: '2 · SYN-ACK is lost',
      explain: 'The server replies, but the segment is dropped on the way (congestion, a full queue, a flaky link). Nothing tells the client; it simply hears nothing.',
      phase: 'handshake',
    });
    frames.push({
      segment: null,
      event: { side: 'client', label: 'Retransmission timer fires' },
      client: 'SYN_SENT',
      server: 'SYN_RCVD',
      title: 'Timeout: the client retransmits',
      explain: 'The client started a retransmission timer when it sent the SYN. The initial timeout is 1 second (RFC 6298) and doubles on each retry, which is why a lossy handshake can stall connect() for seconds. The client sends the same SYN again with the same ISN.',
      phase: 'handshake',
    });
    frames.push({
      segment: { from: 'client', to: 'server', flags: ['SYN'], seq: c, len: 0 },
      client: 'SYN_SENT',
      server: 'SYN_RCVD',
      title: 'SYN (retransmitted)',
      explain: `Same segment, same ISN ${c}. The server recognises the duplicate SYN for the half-open connection and repeats its SYN-ACK.`,
      phase: 'handshake',
    });
  }

  frames.push({
    segment: { from: 'server', to: 'client', flags: ['SYN', 'ACK'], seq: s, ack: seqAdd(c, 1), len: 0 },
    client: 'ESTABLISHED',
    server: 'SYN_RCVD',
    title: '2 · Server sends SYN-ACK',
    explain: `One segment does two jobs: ACK ${seqAdd(c, 1)} says "I received everything before byte ${seqAdd(c, 1)}, send that next", and SYN announces the server's own ISN (${s}). When it arrives the client is ESTABLISHED and may send data.`,
    phase: 'handshake',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['ACK'], seq: seqAdd(c, 1), ack: seqAdd(s, 1), len: 0 },
    client: 'ESTABLISHED',
    server: 'ESTABLISHED',
    title: '3 · Client sends ACK',
    explain: `The client acknowledges the server's SYN with ACK ${seqAdd(s, 1)}. Both directions now have agreed starting numbers and the server moves to ESTABLISHED. Total cost before any data: one round trip (1 RTT) for the client, 1.5 RTT for the server.`,
    phase: 'handshake',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['PSH', 'ACK'], seq: seqAdd(c, 1), ack: seqAdd(s, 1), len: n },
    client: 'ESTABLISHED',
    server: 'ESTABLISHED',
    title: '4 · Client sends the request',
    explain: `${n} bytes of application data (for example an HTTP request) numbered ${seqAdd(c, 1)} to ${seqAdd(c, n)}. In practice the client often sends this right after (or together with) the final handshake ACK.`,
    phase: 'data',
  });

  frames.push({
    segment: { from: 'server', to: 'client', flags: ['PSH', 'ACK'], seq: seqAdd(s, 1), ack: seqAdd(c, 1 + n), len: m },
    client: 'ESTABLISHED',
    server: 'ESTABLISHED',
    title: '5 · Server responds',
    explain: `The server sends ${m} bytes and, in the same segment, ACK ${seqAdd(c, 1 + n)}: the request arrived (${seqAdd(c, 1)} + ${n} bytes). Piggy-backing ACKs on data saves segments. Large responses are split into MSS-sized segments; one is drawn here.`,
    phase: 'data',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['ACK'], seq: seqAdd(c, 1 + n), ack: seqAdd(s, 1 + m), len: 0 },
    client: 'ESTABLISHED',
    server: 'ESTABLISHED',
    title: '6 · Client acknowledges the response',
    explain: `ACK ${seqAdd(s, 1 + m)} confirms all ${m} response bytes. Without this the server would retransmit after its timer expires.`,
    phase: 'data',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['FIN', 'ACK'], seq: seqAdd(c, 1 + n), ack: seqAdd(s, 1 + m), len: 0 },
    client: 'FIN_WAIT_1',
    server: 'CLOSE_WAIT',
    title: '7 · Client closes: FIN',
    explain: 'close() sends FIN: "I will send no more data". Like SYN, FIN consumes one sequence number. The connection is now half-closed; the server can still send. The server application sees end-of-file on its next read() and moves to CLOSE_WAIT.',
    phase: 'close',
  });

  frames.push({
    segment: { from: 'server', to: 'client', flags: ['ACK'], seq: seqAdd(s, 1 + m), ack: seqAdd(c, 2 + n), len: 0 },
    client: 'FIN_WAIT_2',
    server: 'CLOSE_WAIT',
    title: '8 · Server acknowledges the FIN',
    explain: `ACK ${seqAdd(c, 2 + n)} covers the FIN. The client waits in FIN_WAIT_2 for the server to finish. A server stuck in CLOSE_WAIT usually means the application forgot to close its socket.`,
    phase: 'close',
  });

  frames.push({
    segment: { from: 'server', to: 'client', flags: ['FIN', 'ACK'], seq: seqAdd(s, 1 + m), ack: seqAdd(c, 2 + n), len: 0 },
    client: 'TIME_WAIT',
    server: 'LAST_ACK',
    title: '9 · Server closes: FIN',
    explain: 'The server application calls close(), so the server sends its own FIN and waits in LAST_ACK. When it arrives the client enters TIME_WAIT.',
    phase: 'close',
  });

  frames.push({
    segment: { from: 'client', to: 'server', flags: ['ACK'], seq: seqAdd(c, 2 + n), ack: seqAdd(s, 2 + m), len: 0 },
    client: 'TIME_WAIT',
    server: 'CLOSED',
    title: '10 · Client sends the last ACK',
    explain: `ACK ${seqAdd(s, 2 + m)} acknowledges the server's FIN and the server socket is CLOSED. The client stays in TIME_WAIT for 2 × MSL so it can re-send this ACK if it is lost and so delayed segments of this connection die out before the same port pair is reused.`,
    phase: 'close',
  });

  frames.push({
    segment: null,
    event: { side: 'client', label: 'TIME_WAIT expires (2 × MSL)' },
    client: 'CLOSED',
    server: 'CLOSED',
    title: 'Both sides are CLOSED',
    explain: 'Four segments closed the connection because each direction is closed independently. Busy clients that open many short connections can run out of ephemeral ports while sockets sit in TIME_WAIT; connection reuse (HTTP keep-alive, pooling) avoids paying the handshake and the close every time.',
    phase: 'close',
  });

  return frames;
}

/** Display a sequence number either absolute or relative to the sender's ISN (Wireshark style). */
export function displaySeq(value: number, isn: number, relative: boolean): string {
  return String(relative ? (((value - isn) % MOD) + MOD) % MOD : value);
}
