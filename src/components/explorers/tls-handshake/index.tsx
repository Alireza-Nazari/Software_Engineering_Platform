/**
 * TLS handshake explorer: compare TLS 1.2, TLS 1.3 and TLS 1.3 resumption with 0-RTT
 * message by message, with what is encrypted and which keys each side holds. Owner: lab-sys.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Chip, Explain, ExplorerFrame, Segmented, SequenceDiagram, Stat, StepControls, useStepper, type SeqMessage } from '../../../lib/lab-sys/ui';
import { MODE_LABEL, displayName, flightsSoFar, roundTripsBeforeData, tlsSteps, type KeyState, type Protection, type TlsMode } from './model';

export const meta: ExplorerMeta = {
  id: 'tls-handshake',
  title: 'TLS handshake',
  summary: 'Compare TLS 1.2, TLS 1.3 and 0-RTT resumption message by message: what is encrypted, who holds which keys, how many round trips.',
  category: 'networking',
  stage: 3,
  tags: ['tls', 'https', 'security layer', 'certificates', 'diffie-hellman', '0-rtt'],
  height: 640,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  mode: TlsMode;
}

const PROTECTION_LABEL: Record<Protection, string> = {
  plain: 'Plaintext',
  handshake: 'Handshake keys',
  application: 'Application keys',
  early: 'Early-data keys (replayable)',
};
const PROTECTION_TONE = { plain: 'warning', handshake: 'info', application: 'success', early: 'accent' } as const;
const KEY_LABEL: Record<KeyState, string> = { none: 'no keys', handshake: 'handshake keys', application: 'application keys' };

export default function TlsHandshakeExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [mode, setMode] = useState<TlsMode>(initial.mode === 'tls12' || initial.mode === 'tls13-0rtt' ? initial.mode : 'tls13');
  const steps = useMemo(() => tlsSteps(mode), [mode]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index]!;

  const messages: SeqMessage[] = steps.map((s) => ({
    from: s.from,
    to: s.to,
    label: displayName(s),
    detail: s.fields.length ? s.fields.join(' · ') : undefined,
    kind: s.local ? 'self' : s.protection === 'plain' ? 'normal' : 'encrypted',
  }));
  const plainCount = steps.slice(0, stepper.index + 1).filter((s) => !s.local && s.protection === 'plain').length;
  const flights = flightsSoFar(steps, stepper.index);

  return (
    <ExplorerFrame
      standalone={standalone}
      label="TLS handshake explorer"
      lead={
        <>
          TLS gives a TCP connection three properties: <strong>confidentiality</strong> (encryption), <strong>integrity</strong> (tamper detection) and <strong>authentication</strong> (the server proves who it is with a certificate). The handshake agrees on fresh keys with ephemeral Diffie-Hellman before any application data flows. In the diagram, <code>{'{X}'}</code> is encrypted with handshake keys and <code>[X]</code> with application keys, as in RFC 8446; encrypted messages are drawn with a double line.
        </>
      }
      tryThis={[
        'Count the round trips before the request leaves in TLS 1.2 and in TLS 1.3. Why could 1.3 send its key share in the first message?',
        'In TLS 1.2, notice that the certificate travels in plaintext. In 1.3 only ClientHello and ServerHello are readable.',
        'Open 0-RTT: the request rides in the first flight. Read why a server must refuse non-idempotent early data.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented
          label="Protocol"
          value={mode}
          onChange={(v) => {
            setMode(v);
            stepper.reset();
          }}
          options={(Object.keys(MODE_LABEL) as TlsMode[]).map((m) => ({ value: m, label: MODE_LABEL[m] }))}
        />
      </div>
      <StepControls stepper={stepper} label="Message" />
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <SequenceDiagram title={`${MODE_LABEL[mode]} handshake`} participants={[{ id: 'client', label: 'Client', sub: 'browser' }, { id: 'server', label: 'Server', sub: 'example.com:443' }]} messages={messages} current={stepper.index} laneWidth={230} rowHeight={46} onSelect={stepper.set} />
        </div>
        <div className="lsx-side">
          <Explain title={step.local ? step.name : displayName(step)} tone={step.protection === 'early' ? 'warning' : step.clientCanSend && step.serverAuthenticated ? 'success' : 'default'}>
            {step.explain}
          </Explain>
          <div className="lsx-row">
            <span className="lsx-group-label">This message</span>
            {step.local ? <Chip>Local computation</Chip> : <Chip tone={PROTECTION_TONE[step.protection]}>{PROTECTION_LABEL[step.protection]}</Chip>}
          </div>
          <div className="lsx-stats">
            <Stat label="TLS round trips before data" value={`${roundTripsBeforeData(mode)} RTT`} hint="plus 1 RTT for the TCP handshake" />
            <Stat label="Half-trips so far" value={flights} hint="each direction change" />
            <Stat label="Readable by observers" value={plainCount} hint="plaintext messages so far" tone={plainCount > 3 ? 'warning' : 'default'} />
          </div>
          <dl className="lsx-kv">
            <dt>Client holds</dt>
            <dd>{KEY_LABEL[step.client]}</dd>
            <dt>Server holds</dt>
            <dd>{KEY_LABEL[step.server]}</dd>
            <dt>Server authenticated</dt>
            <dd>{step.serverAuthenticated ? 'yes' : 'not yet'}</dd>
            <dt>Client may send data</dt>
            <dd>{step.clientCanSend ? 'yes' : 'not yet'}</dd>
          </dl>
        </div>
      </div>
    </ExplorerFrame>
  );
}
