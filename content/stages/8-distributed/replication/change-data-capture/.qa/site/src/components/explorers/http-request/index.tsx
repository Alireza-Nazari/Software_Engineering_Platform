/**
 * HTTP request builder: compose a request and see the exact bytes an HTTP/1.1 client writes to
 * the socket, as annotated text or a hex dump, with protocol warnings. Owner: lab-sys.
 */
import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { ExplorerFrame, Segmented, Stat, fmtInt } from '../../../lib/lab-sys/ui';
import { METHODS, PRESETS, buildRequest, hexDump, type HeaderRow, type Method, type Part, type RequestInput } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'http-request',
  title: 'HTTP request builder',
  summary: 'Build an HTTP/1.1 request and see the exact bytes on the wire: request line, headers, CRLFs, Content-Length and body, as text or hex.',
  category: 'networking',
  stage: 3,
  tags: ['http', 'http/1.1', 'headers', 'content-length', 'crlf', 'bytes', 'header injection'],
  height: 720,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  preset: string;
}

/** Header values are edited with escapes so CR/LF can be typed: "\r\n" ⇄ real line break. */
const escapeValue = (v: string) => v.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
const unescapeValue = (v: string) => v.replace(/\\r/g, '\r').replace(/\\n/g, '\n');

const KIND_LABEL: Record<Part['kind'], string> = {
  'request-line': 'request line',
  header: 'header',
  'auto-header': 'added by the client',
  blank: 'end of headers',
  body: 'body',
};

export default function HttpRequestExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const id = useId();
  const start = PRESETS.find((p) => p.id === initial.preset) ?? PRESETS[0]!;
  const [req, setReq] = useState<RequestInput>(start.input);
  const [view, setView] = useState<'text' | 'hex'>('text');
  const built = buildRequest(req);
  const update = (patch: Partial<RequestInput>) => setReq((r) => ({ ...r, ...patch }));
  const setHeader = (i: number, patch: Partial<HeaderRow>) => update({ headers: req.headers.map((h, j) => (j === i ? { ...h, ...patch } : h)) });

  return (
    <ExplorerFrame
      standalone={standalone}
      label="HTTP request builder"
      lead={
        <>
          An HTTP/1.1 request is <strong>plain text with strict framing</strong>: a request line, header lines, an empty line, then an optional body. Every line ends with the two bytes <code>\r\n</code> (CRLF), and <code>Content-Length</code> tells the server where the body stops. Edit the request on the left; the right side is exactly what the client writes to the TCP connection.
        </>
      }
      tryThis={[
        'Load "POST JSON": the body has 23 characters but more bytes. Find the two bytes of "é" in the hex view.',
        'Delete the Host header row: clients always add it because one IP address serves many sites.',
        'Load "Header injection" and see how a line break in a value forges an extra header.',
        'Set Content-Length by hand to a wrong number and read the warning about request smuggling.',
      ]}
    >
      <div className="lsx-toolbar">
        <div className="lsx-group" role="group" aria-label="Examples">
          <span className="lsx-group-label">Examples</span>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" className="btn btn-secondary btn-sm" onClick={() => setReq(p.input)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="lsx-split lsx-split-even">
        <form className="lsx-side" onSubmit={(e) => e.preventDefault()} aria-label="Request editor">
          <div className="lsx-row">
            <div className="lsx-field">
              <label className="label" htmlFor={`${id}-m`}>
                Method
              </label>
              <select id={`${id}-m`} className="select" value={req.method} onChange={(e) => update({ method: e.currentTarget.value as Method })}>
                {METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="lsx-field grow">
              <label className="label" htmlFor={`${id}-u`}>
                URL
              </label>
              <input id={`${id}-u`} className="input font-mono" value={req.url} spellCheck={false} autoCapitalize="off" onChange={(e) => update({ url: e.currentTarget.value })} />
            </div>
          </div>
          <fieldset className="lsx-field">
            <legend className="label">Headers</legend>
            <p className="hint">
              Type <code>\r\n</code> in a value to insert a real line break.
            </p>
            <div className="lsx-headers">
              {req.headers.map((h, i) => (
                <div key={i} className="lsx-header-row">
                  <input className="input font-mono" aria-label={`Header ${i + 1} name`} placeholder="Name" value={h.name} spellCheck={false} onChange={(e) => setHeader(i, { name: e.currentTarget.value })} />
                  <input className="input font-mono" aria-label={`Header ${i + 1} value`} placeholder="Value" value={escapeValue(h.value)} spellCheck={false} onChange={(e) => setHeader(i, { value: unescapeValue(e.currentTarget.value) })} />
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove header ${h.name || i + 1}`} onClick={() => update({ headers: req.headers.filter((_, j) => j !== i) })}>
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ headers: [...req.headers, { name: '', value: '' }] })}>
                <Plus size={14} aria-hidden="true" /> Add header
              </button>
            </div>
          </fieldset>
          <div className="lsx-field">
            <label className="label" htmlFor={`${id}-b`}>
              Body
            </label>
            <textarea id={`${id}-b`} className="textarea font-mono" rows={3} value={req.body} spellCheck={false} onChange={(e) => update({ body: e.currentTarget.value })} placeholder="Empty (typical for GET)" />
          </div>
        </form>

        <div className="lsx-side">
          <div className="lsx-toolbar">
            <h4 className="lsx-h">On the wire</h4>
            <div className="lsx-toolbar-end">
              <Segmented label="View" hideLabel value={view} onChange={setView} options={[{ value: 'text', label: 'Annotated' }, { value: 'hex', label: 'Hex dump' }]} />
            </div>
          </div>
          {!built.parts.length ? (
            <div className="lsx-pre" role="alert">
              Fix the URL to see the request.
            </div>
          ) : view === 'text' ? (
            <pre className="lsx-pre lsx-wire" tabIndex={0} aria-label="Request bytes as text, CRLF shown as \r\n">
              {built.parts.map((p, i) => (
                <span key={i} className="lsx-wire-line" data-kind={p.kind} title={KIND_LABEL[p.kind]}>
                  {p.text}
                  {p.crlf && <span className="lsx-crlf">\r\n</span>}
                  {p.crlf && '\n'}
                </span>
              ))}
            </pre>
          ) : (
            <pre className="lsx-pre" tabIndex={0} aria-label="Hex dump of the request bytes">
              {hexDump(built.bytes)
                .map((r) => `${r.offset}  ${r.hex.join(' ').padEnd(47)}  ${r.ascii}`)
                .join('\n')}
            </pre>
          )}
          <div className="lsx-legend" aria-hidden="true">
            <span data-kind="request-line">request line</span>
            <span data-kind="header">header</span>
            <span data-kind="auto-header">added by client</span>
            <span data-kind="body">body</span>
          </div>
          <div className="lsx-stats">
            <Stat label="Total bytes" value={fmtInt(built.bytes.length)} />
            <Stat label="Head bytes" value={fmtInt(built.headerBytes)} hint="incl. CRLFs" />
            <Stat label="Body bytes" value={fmtInt(built.bodyBytes)} />
            <Stat label="Connect to" value={built.host ? `${built.port}` : '—'} hint={built.host ? `${built.host}, ${built.secure ? 'TLS' : 'plain TCP'}` : undefined} />
          </div>
          {built.warnings.length > 0 && (
            <ul className="lsx-warnings" aria-label="Protocol notes">
              {built.warnings.map((w, i) => (
                <li key={i} data-level={w.level}>
                  <span className="lsx-chip" data-tone={w.level === 'error' ? 'danger' : w.level === 'warning' ? 'warning' : 'info'}>
                    {w.level === 'error' ? 'Error' : w.level === 'warning' ? 'Warning' : 'Note'}
                  </span>
                  <span>{w.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ExplorerFrame>
  );
}
