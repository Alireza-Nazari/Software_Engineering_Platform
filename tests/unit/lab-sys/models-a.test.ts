/** Unit tests for lab-sys explorer models (networking, systems, databases). Owner: lab-sys. */
import { describe, expect, it } from 'vitest';
import { buildTcpFrames, displaySeq, seqAdd } from '../../../src/components/explorers/tcp-handshake/model';
import { roundTripsBeforeData, tlsSteps } from '../../../src/components/explorers/tls-handshake/model';
import { parseName, resolveSteps, resolverCache } from '../../../src/components/explorers/dns/model';
import { buildRequest, hexDump, PRESETS } from '../../../src/components/explorers/http-request/model';
import { TYPICAL_LIFE, apply, available, replay } from '../../../src/components/explorers/process-lifecycle/model';
import { LOST_UPDATE, alternating, run, runToEnd } from '../../../src/components/explorers/race-condition/model';
import { accessOrder, simulateCache, stats, fmtNs, humanScale } from '../../../src/components/explorers/memory-hierarchy/model';
import { LEVELS, SCENARIOS, STANDARD, anomalyOccurs, runScenario, scenarioById } from '../../../src/components/explorers/isolation-levels/model';

describe('tcp-handshake model', () => {
  it('numbers the handshake correctly', () => {
    const f = buildTcpFrames({ clientIsn: 1000, serverIsn: 5000, request: 120, response: 900, loseSynAck: false });
    const segs = f.filter((x) => x.segment).map((x) => x.segment!);
    expect(segs[0]).toMatchObject({ flags: ['SYN'], seq: 1000 });
    expect(segs[1]).toMatchObject({ flags: ['SYN', 'ACK'], seq: 5000, ack: 1001 });
    expect(segs[2]).toMatchObject({ flags: ['ACK'], seq: 1001, ack: 5001 });
    // response ACKs the request bytes
    expect(segs[4]).toMatchObject({ ack: 1121 });
    // FIN consumes a sequence number
    const lastAck = segs.at(-1)!;
    expect(lastAck).toMatchObject({ seq: 1122, ack: 5902 });
    expect(f.at(-1)).toMatchObject({ client: 'CLOSED', server: 'CLOSED' });
  });
  it('retransmits after a lost SYN-ACK', () => {
    const f = buildTcpFrames({ clientIsn: 1, serverIsn: 2, request: 1, response: 1, loseSynAck: true });
    expect(f.some((x) => x.segment?.lost)).toBe(true);
    expect(f.filter((x) => x.segment?.flags.join() === 'SYN').length).toBe(2);
  });
  it('wraps sequence numbers modulo 2^32 and shows relative numbers', () => {
    expect(seqAdd(2 ** 32 - 1, 2)).toBe(1);
    expect(displaySeq(1001, 1000, true)).toBe('1');
    expect(displaySeq(1001, 1000, false)).toBe('1001');
  });
});

describe('tls-handshake model', () => {
  it('has the right round trips and encrypted messages', () => {
    expect(roundTripsBeforeData('tls12')).toBe(2);
    expect(roundTripsBeforeData('tls13')).toBe(1);
    expect(roundTripsBeforeData('tls13-0rtt')).toBe(0);
    const cert13 = tlsSteps('tls13').find((s) => s.name === 'Certificate')!;
    const cert12 = tlsSteps('tls12').find((s) => s.name === 'Certificate')!;
    expect(cert13.protection).toBe('handshake');
    expect(cert12.protection).toBe('plain');
    expect(tlsSteps('tls13-0rtt')[1]!.protection).toBe('early');
  });
});

describe('dns model', () => {
  it('validates hostnames', () => {
    expect(parseName('www.example.com').ok).toBe(true);
    expect(parseName('www.example.com.').fqdn).toBe('www.example.com');
    expect(parseName('localhost').ok).toBe(false);
    expect(parseName('bad..name').ok).toBe(false);
    expect(parseName('-bad.com').ok).toBe(false);
    expect(parseName(`${'a'.repeat(64)}.com`).ok).toBe(false);
  });
  it('walks root, tld, auth with a cold cache and skips them when warm', () => {
    const n = parseName('api.shop.example.org');
    expect(n.zone).toBe('example.org');
    const cold = resolveSteps(n, 'cold');
    expect(cold.map((s) => s.to)).toEqual(['resolver', 'root', 'resolver', 'tld', 'resolver', 'auth', 'resolver', 'stub']);
    expect(resolveSteps(n, 'warm-tld').some((s) => s.to === 'root')).toBe(false);
    expect(resolveSteps(n, 'warm-answer')).toHaveLength(2);
    const cache = resolverCache(cold, cold.length - 1, 'cold', n);
    expect(cache.map((r) => r.name)).toContain('api.shop.example.org');
  });
});

describe('http-request model', () => {
  it('serializes a GET with CRLFs and an automatic Host header', () => {
    const r = buildRequest({ method: 'GET', url: 'https://example.com/a?b=1', headers: [{ name: 'Accept', value: '*/*' }], body: '' });
    const text = new TextDecoder().decode(r.bytes);
    expect(text).toBe('GET /a?b=1 HTTP/1.1\r\nHost: example.com\r\nAccept: */*\r\n\r\n');
    expect(r.port).toBe(443);
    expect(r.ok).toBe(true);
  });
  it('counts body bytes in UTF-8 for Content-Length', () => {
    const r = buildRequest(PRESETS.find((p) => p.id === 'post')!.input);
    expect(r.bodyBytes).toBe(24); // "é" is two bytes
    expect(new TextDecoder().decode(r.bytes)).toContain('Content-Length: 24\r\n');
    expect(r.port).toBe(8080);
    expect(new TextDecoder().decode(r.bytes)).toContain('Host: api.example.com:8080\r\n');
  });
  it('flags header injection, bad names and wrong Content-Length', () => {
    expect(buildRequest(PRESETS.find((p) => p.id === 'inject')!.input).ok).toBe(false);
    expect(buildRequest({ method: 'GET', url: 'http://x.test/', headers: [{ name: 'Bad Name', value: '1' }], body: '' }).ok).toBe(false);
    expect(buildRequest({ method: 'POST', url: 'http://x.test/', headers: [{ name: 'Content-Length', value: '3' }], body: 'hello' }).ok).toBe(false);
    expect(buildRequest({ method: 'GET', url: 'notaurl', headers: [], body: '' }).ok).toBe(false);
  });
  it('hex dumps 16 bytes per row', () => {
    const rows = hexDump(new TextEncoder().encode('GET / HTTP/1.1\r\n\r\n'));
    expect(rows).toHaveLength(2);
    expect(rows[0]!.hex[0]).toBe('47');
    expect(rows[0]!.ascii.startsWith('GET /')).toBe(true);
  });
});

describe('process-lifecycle model', () => {
  it('only allows valid transitions', () => {
    expect(apply('blocked', 'dispatch')).toBeNull();
    expect(apply('running', 'exit')).toBe('zombie');
    expect(available('new').map((t) => t.event)).toEqual(['admit']);
    expect(replay(TYPICAL_LIFE)).toBe('terminated');
  });
});

describe('race-condition model', () => {
  it('loses an update without a lock', () => {
    expect(run('unsafe', 1, LOST_UPDATE).counter).toBe(1);
  });
  it('never loses updates with a mutex or atomics', () => {
    for (const mode of ['lock', 'atomic'] as const) {
      for (const n of [1, 2]) {
        expect(runToEnd(mode, n, [...LOST_UPDATE, ...LOST_UPDATE]).counter).toBe(2 * n);
        expect(run(mode, n, alternating(mode, n)).counter).toBe(2 * n);
      }
    }
  });
  it('blocks the second thread on acquire', () => {
    const s = run('lock', 1, ['A', 'B']);
    expect(s.trace[1]!.blocked).toBe(true);
    expect(s.threads.B.pc).toBe(0);
  });
});

describe('memory-hierarchy model', () => {
  it('row order hits 15 of 16, column order with a small cache always misses', () => {
    const row = stats(simulateCache(accessOrder('row'), 4).accesses);
    expect(row.misses).toBe(16);
    expect(row.hits).toBe(240);
    const col = stats(simulateCache(accessOrder('column'), 8).accesses);
    expect(col.hits).toBe(0);
    const colBig = stats(simulateCache(accessOrder('column'), 16).accesses);
    expect(colBig.misses).toBe(16);
  });
  it('formats latencies', () => {
    expect(fmtNs(100)).toBe('100 ns');
    expect(fmtNs(50_000)).toBe('50 µs');
    expect(fmtNs(150_000_000)).toBe('150 ms');
    expect(humanScale(5_000_000)).toBe('57.9 days');
  });
});

describe('isolation-levels engine', () => {
  it('matches the expected PostgreSQL-style behaviour', () => {
    const expected: Record<string, Record<string, boolean>> = {
      'dirty-read': { RU: true, RC: false, RR: false, SER: false },
      'non-repeatable': { RU: true, RC: true, RR: false, SER: false },
      phantom: { RU: true, RC: true, RR: false, SER: false },
      'lost-update': { RU: true, RC: true, RR: false, SER: false },
      'write-skew': { RU: true, RC: true, RR: true, SER: false },
    };
    for (const s of SCENARIOS) for (const l of LEVELS) expect([s.id, l, anomalyOccurs(s.id, l)]).toEqual([s.id, l, expected[s.id]![l]]);
  });
  it('is never weaker than the SQL standard', () => {
    for (const s of SCENARIOS) for (const l of LEVELS) if (!STANDARD[s.id][l]) expect(anomalyOccurs(s.id, l)).toBe(false);
  });
  it('computes the lost-update final balance', () => {
    expect(runScenario(scenarioById('lost-update'), 'RC').final['accounts:1']).toBe(120);
    const rr = runScenario(scenarioById('lost-update'), 'RR');
    expect(rr.final['accounts:1']).toBe(110);
    expect(rr.results[4]!.status).toBe('error');
  });
  it('aborts the second committer on write skew under serializable', () => {
    const r = runScenario(scenarioById('write-skew'), 'SER');
    expect(r.results[4]!.status).toBe('ok');
    expect(r.results[5]!.status).toBe('error');
    expect(r.final['doctors:bob']).toBe('on');
  });
});
