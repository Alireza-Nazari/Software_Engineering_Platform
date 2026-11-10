/**
 * TCP handshake explorer: step through the three-way handshake, a request/response and the
 * four-segment close, with sequence/ACK numbers and both sockets' states. Owner: lab-sys.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Chip, Explain, ExplorerFrame, Segmented, SequenceDiagram, StepControls, useStepper, type SeqMessage } from '../../../lib/lab-sys/ui';
import { DEFAULT_TCP, buildTcpFrames, displaySeq, flagsLabel, type TcpFrame, type TcpState } from './model';

export const meta: ExplorerMeta = {
  id: 'tcp-handshake',
  title: 'TCP handshake and teardown',
  summary: 'Step through SYN, SYN-ACK, ACK, data and the four-way close, with sequence numbers and socket states.',
  category: 'networking',
  stage: 3,
  tags: ['tcp', 'transport layer', 'handshake', 'sequence numbers', 'TIME_WAIT', 'retransmission'],
  height: 640,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  scenario: 'normal' | 'loss';
  relative: boolean;
  step: number;
}

const STATE_TONE: Partial<Record<TcpState, 'success' | 'warning' | 'accent'>> = {
  ESTABLISHED: 'success',
  SYN_SENT: 'accent',
  SYN_RCVD: 'accent',
  TIME_WAIT: 'warning',
  CLOSE_WAIT: 'warning',
};

export default function TcpHandshakeExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [scenario, setScenario] = useState<'normal' | 'loss'>(initial.scenario === 'loss' ? 'loss' : 'normal');
  const [relative, setRelative] = useState<'abs' | 'rel'>(initial.relative ? 'rel' : 'abs');
  const frames = useMemo(() => buildTcpFrames({ ...DEFAULT_TCP, loseSynAck: scenario === 'loss' }), [scenario]);
  const stepper = useStepper(frames.length, { start: Number(initial.step ?? 0) });
  const frame = frames[stepper.index]!;

  const rel = relative === 'rel';
  const fmtSeq = (v: number, from: 'client' | 'server') => displaySeq(v, from === 'client' ? DEFAULT_TCP.clientIsn : DEFAULT_TCP.serverIsn, rel);
  const fmtAck = (v: number, from: 'client' | 'server') => displaySeq(v, from === 'client' ? DEFAULT_TCP.serverIsn : DEFAULT_TCP.clientIsn, rel);

  const messages: SeqMessage[] = frames.slice(1).map((f) => toMessage(f, fmtSeq, fmtAck));

  return (
    <ExplorerFrame
      standalone={standalone}
      label="TCP handshake explorer"
      lead={
        <>
          TCP turns an unreliable packet network into a reliable byte stream. Before any data flows, both ends agree on <strong>starting sequence numbers</strong> with a three-way handshake; afterwards every byte is numbered and every <strong>ACK</strong> names the next byte expected.
        </>
      }
      tryThis={[
        'Step through the normal run and predict each ACK number before you reveal it: ACK = sequence number + bytes received (+1 for SYN or FIN).',
        'Switch to "Lost SYN-ACK" to see why a lossy network makes connect() hang for a second or more.',
        'Toggle relative numbers: tools such as Wireshark show sequence numbers relative to the ISN because the real ones are random 32-bit values.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented
          label="Scenario"
          value={scenario}
          onChange={(v) => {
            setScenario(v);
            stepper.reset();
          }}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'loss', label: 'Lost SYN-ACK' },
          ]}
        />
        <Segmented
          label="Numbers"
          value={relative}
          onChange={setRelative}
          options={[
            { value: 'abs', label: 'Absolute' },
            { value: 'rel', label: 'Relative' },
          ]}
        />
      </div>
      <StepControls stepper={stepper} />
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <SequenceDiagram
            title="TCP segments between client and server"
            participants={[
              { id: 'client', label: 'Client', sub: `ISN ${rel ? 0 : DEFAULT_TCP.clientIsn}` },
              { id: 'server', label: 'Server', sub: `ISN ${rel ? 0 : DEFAULT_TCP.serverIsn}` },
            ]}
            messages={messages}
            current={stepper.index - 1}
            laneWidth={210}
            rowHeight={44}
            onSelect={(i) => stepper.set(i + 1)}
          />
        </div>
        <div className="lsx-side">
          <Explain title={frame.title} tone={frame.segment?.lost ? 'danger' : frame.client === 'ESTABLISHED' && frame.server === 'ESTABLISHED' ? 'success' : 'default'}>
            {frame.explain}
          </Explain>
          <div className="lsx-row" aria-label="Socket states">
            <span className="lsx-group-label">Client</span>
            <Chip tone={STATE_TONE[frame.client] ?? 'default'}>{frame.client}</Chip>
            <span className="lsx-group-label">Server</span>
            <Chip tone={STATE_TONE[frame.server] ?? 'default'}>{frame.server}</Chip>
          </div>
          {frame.segment ? (
            <div className="lsx-stage">
              <h4 className="lsx-h">Segment header</h4>
              <dl className="lsx-kv">
                <dt>Direction</dt>
                <dd>{frame.segment.from === 'client' ? 'client → server' : 'server → client'}</dd>
                <dt>Flags</dt>
                <dd>{flagsLabel(frame.segment)}</dd>
                <dt>Sequence</dt>
                <dd>{fmtSeq(frame.segment.seq, frame.segment.from)}</dd>
                <dt>Acknowledgment</dt>
                <dd>{frame.segment.ack === undefined ? '— (ACK flag not set)' : fmtAck(frame.segment.ack, frame.segment.from)}</dd>
                <dt>Payload</dt>
                <dd>{frame.segment.len} bytes</dd>
                <dt>Delivered</dt>
                <dd>{frame.segment.lost ? 'no — dropped in the network' : 'yes'}</dd>
              </dl>
            </div>
          ) : (
            <p className="lsx-note">{frame.event ? `Event on the ${frame.event.side}: ${frame.event.label}.` : 'No segment yet. Press next to send the first one.'}</p>
          )}
        </div>
      </div>
    </ExplorerFrame>
  );
}

function toMessage(f: TcpFrame, fmtSeq: (v: number, from: 'client' | 'server') => string, fmtAck: (v: number, from: 'client' | 'server') => string): SeqMessage {
  if (!f.segment) {
    const side = f.event?.side ?? 'client';
    return { from: side, to: side, label: f.event?.label ?? '', kind: 'self' };
  }
  const s = f.segment;
  const detail = `seq=${fmtSeq(s.seq, s.from)}${s.ack !== undefined ? ` ack=${fmtAck(s.ack, s.from)}` : ''}${s.len ? ` len=${s.len}` : ''}`;
  return {
    from: s.from,
    to: s.to,
    label: flagsLabel(s),
    detail,
    kind: s.lost ? 'lost' : 'normal',
    note: s.lost ? undefined : s.to === 'client' ? f.client : f.server,
  };
}
