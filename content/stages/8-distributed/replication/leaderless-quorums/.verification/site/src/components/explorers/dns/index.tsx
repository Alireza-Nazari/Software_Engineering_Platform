/**
 * DNS resolution explorer: type a hostname, choose the resolver's cache state and step through
 * the queries and referrals root → TLD → authoritative. Owner: lab-sys.
 */
import { useId, useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Explain, ExplorerFrame, Segmented, SequenceDiagram, Stat, StepControls, fmtInt, useStepper, type SeqMessage } from '../../../lib/lab-sys/ui';
import { elapsedMs, parseName, resolveSteps, resolverCache, type CacheState, type ParsedName } from './model';

export const meta: ExplorerMeta = {
  id: 'dns',
  title: 'DNS resolution',
  summary: 'Resolve a hostname step by step through the recursive resolver, root, TLD and authoritative servers, with caching and TTLs.',
  category: 'networking',
  stage: 3,
  tags: ['dns', 'naming', 'resolver', 'ttl', 'caching', 'udp 53'],
  height: 660,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  name: string;
  cache: CacheState;
}

const PARTICIPANTS = [
  { id: 'stub', label: 'Your OS', sub: 'stub resolver' },
  { id: 'resolver', label: 'Resolver', sub: 'recursive, cache' },
  { id: 'root', label: 'Root', sub: '.' },
  { id: 'tld', label: 'TLD', sub: 'top-level' },
  { id: 'auth', label: 'Authoritative', sub: 'zone owner' },
];

export default function DnsExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const inputId = useId();
  const [text, setText] = useState(typeof initial.name === 'string' ? initial.name : 'www.example.com');
  const [cache, setCache] = useState<CacheState>(initial.cache === 'warm-tld' || initial.cache === 'warm-answer' ? initial.cache : 'cold');
  const parsed = parseName(text);
  const [lastGood, setLastGood] = useState<ParsedName>(() => (parsed.ok ? parsed : parseName('www.example.com')));
  if (parsed.ok && parsed.fqdn !== lastGood.fqdn) setLastGood(parsed);
  const name = parsed.ok ? parsed : lastGood;

  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the validated name
  const steps = useMemo(() => resolveSteps(name, cache), [name.fqdn, cache]);
  const stepper = useStepper(steps.length);
  const step = steps[stepper.index]!;
  const records = resolverCache(steps, stepper.index, cache, name);
  const resolverQueries = steps.slice(0, stepper.index + 1).filter((s) => s.from === 'resolver' && s.kind === 'query').length;

  const messages: SeqMessage[] = steps.map((s) => ({ from: s.from, to: s.to, label: s.label, detail: s.detail.length > 26 ? `${s.detail.slice(0, 25)}…` : s.detail, kind: s.kind === 'query' ? 'normal' : 'async' }));
  const tone = step.kind === 'answer' || step.kind === 'cached' ? 'success' : 'default';

  return (
    <ExplorerFrame
      standalone={standalone}
      label="DNS resolution explorer"
      lead={
        <>
          DNS maps names to addresses through a <strong>hierarchy of delegations</strong>. No server knows everything: the root knows who runs each top-level domain, the TLD knows who runs each domain, and only the domain's <strong>authoritative</strong> server knows the final record. A recursive resolver walks that chain for you and <strong>caches</strong> every answer for its TTL. Queries are solid arrows, responses dashed.
        </>
      }
      tryThis={[
        'Resolve the default name with a cold cache and count how many queries the resolver sends.',
        'Switch to "TLD cached" and "Answer cached": the same lookup costs fewer messages and milliseconds.',
        'Type another name such as api.shop.example.org and watch which servers change.',
      ]}
    >
      <div className="lsx-toolbar">
        <div className="lsx-field">
          <label className="label" htmlFor={inputId}>
            Hostname
          </label>
          <input
            id={inputId}
            className="input font-mono"
            value={text}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            aria-invalid={!parsed.ok}
            aria-describedby={`${inputId}-msg`}
            onChange={(e) => {
              setText(e.currentTarget.value);
              stepper.reset();
            }}
          />
          <span id={`${inputId}-msg`} className="hint" role={parsed.ok ? undefined : 'alert'}>
            {parsed.ok ? `Zone ${name.zone}, top-level domain .${name.tld}` : <span className="text-danger">{parsed.error}</span>}
          </span>
        </div>
        <Segmented
          label="Resolver cache"
          value={cache}
          onChange={(v) => {
            setCache(v);
            stepper.reset();
          }}
          options={[
            { value: 'cold', label: 'Empty' },
            { value: 'warm-tld', label: 'TLD cached' },
            { value: 'warm-answer', label: 'Answer cached' },
          ]}
        />
      </div>
      <StepControls stepper={stepper} label="Message" />
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <SequenceDiagram title={`Resolving ${name.fqdn}`} participants={PARTICIPANTS} messages={messages} current={stepper.index} laneWidth={142} rowHeight={48} onSelect={stepper.set} />
        </div>
        <div className="lsx-side">
          <Explain title={`${stepper.index + 1} · ${step.label}`} tone={tone}>
            {step.explain}
          </Explain>
          <div className="lsx-stats">
            <Stat label="Elapsed (assumed RTTs)" value={`${fmtInt(elapsedMs(steps, stepper.index))} ms`} />
            <Stat label="Queries by resolver" value={resolverQueries} />
          </div>
          <div>
            <h4 className="lsx-h">Resolver cache</h4>
            {records.length === 0 ? (
              <p className="lsx-note">Empty. Nothing learned yet.</p>
            ) : (
              <div className="lsx-scroll">
                <table className="lsx-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Type</th>
                      <th scope="col">Value</th>
                      <th scope="col" className="lsx-num">
                        TTL s
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={`${r.name}${r.type}`} data-current={step.records.some((x) => x.name === r.name && x.type === r.type) && step.to === 'resolver' ? 'true' : undefined}>
                        <td className="font-mono text-xs">{r.name}</td>
                        <td>{r.type}</td>
                        <td className="font-mono text-xs">{r.value}</td>
                        <td className="lsx-num">{fmtInt(r.ttl)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="lsx-note">Simplified: the zone is assumed to be the last two labels, one name server per level is shown, and latencies are illustrative. Addresses come from the documentation ranges.</p>
        </div>
      </div>
    </ExplorerFrame>
  );
}
