/**
 * Settings → Backup and restore (SPEC Part 12): full JSON export, Markdown export of notes, and
 * import with a preview. Merge lists every conflict for the learner to resolve (newest record
 * pre-selected); Replace needs explicit confirmation and offers a backup of current data first.
 * Nothing is written until the learner presses the final button. Owner: data.
 */
import { useEffect, useRef, useState } from 'react';
import { Download, FileJson, FileText, Upload, TriangleAlert, CircleCheck, ChevronDown } from 'lucide-react';
import type { BackupFile } from '../../../lib/db/schema';
import type { Choice, Conflict, MergePlan } from '../../../lib/backup/merge';
import { TABLE_LABELS, backupCounts } from '../../../lib/backup/merge';
import { announce, formatBytes, relativeTime } from '../hooks';
import '../data.css';
import '../data-pages.css';

type Phase =
  | { kind: 'idle' }
  | { kind: 'reading'; name: string }
  | { kind: 'review'; name: string; size: number; backup: BackupFile; plan: MergePlan }
  | { kind: 'applying' }
  | { kind: 'done'; written: number; mode: 'merge' | 'replace' };

const PAGE = 25;

export default function BackupSettings({ contentVersion }: { contentVersion: string }) {
  const [lastBackup, setLastBackup] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState<'json' | 'md' | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [resolutions, setResolutions] = useState<Record<string, Choice>>({});
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    import('../../../lib/db')
      .then(({ getSetting }) => getSetting<number | undefined>('data.lastBackupAt'))
      .then((t) => setLastBackup(t ?? null))
      .catch(() => setLastBackup(null));
  }, []);

  useEffect(() => {
    if (phase.kind === 'review') reviewHeading.current?.focus();
  }, [phase.kind]);

  async function exportJson() {
    setBusy('json');
    setMessage(null);
    try {
      const { downloadBackup } = await import('../../../lib/backup');
      const r = await downloadBackup(contentVersion);
      setLastBackup(Date.now());
      setMessage({ tone: 'success', text: `Saved ${r.name} (${r.records.toLocaleString()} records, ${formatBytes(r.bytes)}).` });
      announce('Backup downloaded');
    } catch (e) {
      setMessage({ tone: 'danger', text: `Export failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(null);
    }
  }

  async function exportMarkdown() {
    setBusy('md');
    setMessage(null);
    try {
      const [{ exportNotesMarkdown, downloadText, notesFileName }, { loadLessonIndex }] = await Promise.all([import('../../../lib/backup'), import('../../../lib/notes/lessons')]);
      const lessons = await loadLessonIndex();
      downloadText(notesFileName(), await exportNotesMarkdown((id) => lessons.get(id), location.origin), 'text/markdown');
      setMessage({ tone: 'success', text: 'Notes and highlights exported as Markdown.' });
    } catch (e) {
      setMessage({ tone: 'danger', text: `Export failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(null);
    }
  }

  async function readFile(file: File) {
    setMessage(null);
    setPhase({ kind: 'reading', name: file.name });
    try {
      const text = await file.text();
      const { previewImport, newestResolutions } = await import('../../../lib/backup');
      const { backup, plan } = await previewImport(text);
      setResolutions(newestResolutions(plan));
      setMode('merge');
      setConfirmReplace(false);
      setShown(PAGE);
      setPhase({ kind: 'review', name: file.name, size: file.size, backup, plan });
    } catch (e) {
      setPhase({ kind: 'idle' });
      setMessage({ tone: 'danger', text: e instanceof Error ? e.message : String(e) });
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function apply() {
    if (phase.kind !== 'review') return;
    const { plan, backup } = phase;
    setPhase({ kind: 'applying' });
    try {
      const lib = await import('../../../lib/backup');
      const r = mode === 'merge' ? await lib.applyMerge(plan, resolutions) : await lib.replaceAll(backup);
      setPhase({ kind: 'done', written: r.written, mode });
      announce(mode === 'merge' ? 'Backup merged' : 'Data replaced from backup');
    } catch (e) {
      setPhase(phase);
      setMessage({ tone: 'danger', text: `Import failed, nothing was changed: ${e instanceof Error ? e.message : String(e)}` });
    }
  }

  const setAll = (fn: (c: Conflict) => Choice) => {
    if (phase.kind !== 'review') return;
    setResolutions(Object.fromEntries(phase.plan.conflicts.map((c) => [c.id, fn(c)])));
  };

  return (
    <div className="ds-stack">
      <div className="ds-backup-grid">
        <div className="ds-tile">
          <span className="ds-tile-icon" aria-hidden>
            <FileJson size={18} />
          </span>
          <div className="ds-tile-body">
            <p className="ds-tile-title">Full backup</p>
            <p className="hint">Progress, evidence, notes, highlights, bookmarks, cards, reviews, playground files and settings in one JSON file.</p>
            <p className="hint">{lastBackup === undefined ? ' ' : lastBackup ? `Last backup ${relativeTime(lastBackup)}.` : 'No backup made yet on this device.'}</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={exportJson} disabled={busy !== null}>
            <Download size={14} aria-hidden /> {busy === 'json' ? 'Preparing…' : 'Download backup'}
          </button>
        </div>
        <div className="ds-tile">
          <span className="ds-tile-icon" aria-hidden>
            <FileText size={18} />
          </span>
          <div className="ds-tile-body">
            <p className="ds-tile-title">Notes as Markdown</p>
            <p className="hint">One readable .md file with every note and highlight, grouped by lesson with links back.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportMarkdown} disabled={busy !== null}>
            <Download size={14} aria-hidden /> {busy === 'md' ? 'Preparing…' : 'Export notes'}
          </button>
        </div>
      </div>

      {message && (
        <p className={`ds-message`} data-tone={message.tone} role={message.tone === 'danger' ? 'alert' : 'status'}>
          {message.tone === 'danger' ? <TriangleAlert size={15} aria-hidden /> : <CircleCheck size={15} aria-hidden />}
          <span>{message.text}</span>
        </p>
      )}

      {(phase.kind === 'idle' || phase.kind === 'reading' || phase.kind === 'done') && (
        <div
          className="ds-drop"
          data-drag={drag || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer.files[0];
            if (f) void readFile(f);
          }}
        >
          <Upload size={18} aria-hidden className="text-fg-subtle" />
          <div className="grid gap-1 text-center">
            <p className="ds-tile-title">Restore from a backup</p>
            <p className="hint">Drop a .json backup here or choose a file. You will see exactly what changes before anything is written.</p>
          </div>
          <input ref={fileInput} type="file" accept="application/json,.json" className="sr-only" id="ds-import-file" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
          <label htmlFor="ds-import-file" className="btn btn-secondary btn-sm ds-file-btn">
            {phase.kind === 'reading' ? `Reading ${phase.name}…` : 'Choose backup file'}
          </label>
          {phase.kind === 'done' && (
            <p className="ds-message" data-tone="success" role="status">
              <CircleCheck size={15} aria-hidden />
              <span>
                {phase.mode === 'merge' ? 'Merged' : 'Replaced'}: {phase.written.toLocaleString()} record{phase.written === 1 ? '' : 's'} written. Mastery levels were recomputed.
              </span>
            </p>
          )}
        </div>
      )}

      {phase.kind === 'applying' && (
        <div className="ds-review" aria-busy="true">
          <p className="hint" role="status">
            Writing records…
          </p>
          <div className="progress">
            <span className="ds-indeterminate" />
          </div>
        </div>
      )}

      {phase.kind === 'review' && (
        <section className="ds-review" aria-labelledby="ds-review-title">
          <header className="ds-review-head">
            <div className="min-w-0">
              <h3 id="ds-review-title" className="ds-review-title" tabIndex={-1} ref={reviewHeading}>
                Review import
              </h3>
              <p className="hint truncate">
                {phase.name} · {formatBytes(phase.size)} · exported {phase.backup.exportedAt ? new Date(phase.backup.exportedAt).toLocaleString() : 'at an unknown time'}
                {phase.backup.app.version ? ` · app ${phase.backup.app.version}` : ''}
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPhase({ kind: 'idle' })}>
              Cancel
            </button>
          </header>

          <ul className="ds-counts" aria-label="Records in the backup">
            {backupCounts(phase.backup).map((c) => (
              <li key={c.table}>
                <span>{TABLE_LABELS[c.table]}</span>
                <span className="ds-count-n">{c.count.toLocaleString()}</span>
              </li>
            ))}
          </ul>

          <fieldset className="ds-field">
            <legend className="label">How should the backup be applied?</legend>
            <div className="ds-modes">
              <label className="ds-mode" data-checked={mode === 'merge' || undefined}>
                <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
                <span>
                  <span className="ds-mode-title">Merge (recommended)</span>
                  <span className="hint">Adds what is new, keeps everything you have. Differences are listed below for you to decide.</span>
                </span>
              </label>
              <label className="ds-mode" data-checked={mode === 'replace' || undefined}>
                <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span>
                  <span className="ds-mode-title">Replace</span>
                  <span className="hint">Deletes all learner data on this device, then loads the backup.</span>
                </span>
              </label>
            </div>
          </fieldset>

          {mode === 'merge' ? (
            <>
              <dl className="ds-plan">
                <div>
                  <dt>New records</dt>
                  <dd>{phase.plan.totals.add.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{phase.plan.totals.update.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Already identical</dt>
                  <dd>{phase.plan.totals.same.toLocaleString()}</dd>
                </div>
                <div data-attention={phase.plan.totals.conflicts > 0 || undefined}>
                  <dt>Conflicts</dt>
                  <dd>{phase.plan.totals.conflicts.toLocaleString()}</dd>
                </div>
              </dl>
              {phase.plan.conflicts.length > 0 && (
                <div className="ds-conflicts">
                  <div className="ds-conflicts-head">
                    <p className="text-ui text-fg">
                      <strong>{phase.plan.conflicts.length}</strong> record{phase.plan.conflicts.length === 1 ? ' differs' : 's differ'} between this device and the backup. The newer version is pre-selected; change any you like.
                    </p>
                    <div className="ds-bulk" role="group" aria-label="Resolve all conflicts">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAll((c) => c.newest)}>
                        Newest for all
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAll(() => 'local')}>
                        Keep all mine
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAll(() => 'incoming')}>
                        Use all from backup
                      </button>
                    </div>
                  </div>
                  <ul className="ds-conflict-list">
                    {phase.plan.conflicts.slice(0, shown).map((c) => (
                      <ConflictRow key={c.id} c={c} choice={resolutions[c.id]} onChoose={(v) => setResolutions((r) => ({ ...r, [c.id]: v }))} />
                    ))}
                  </ul>
                  {shown < phase.plan.conflicts.length && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown((s) => s + PAGE)}>
                      Show {Math.min(PAGE, phase.plan.conflicts.length - shown)} more of {phase.plan.conflicts.length - shown}
                    </button>
                  )}
                </div>
              )}
              <div className="ds-review-foot">
                <span className="hint">
                  {phase.plan.totals.add + phase.plan.totals.update + Object.values(resolutions).filter((v) => v === 'incoming').length === 0
                    ? 'Nothing to change: this device already has everything in the backup.'
                    : `${(phase.plan.totals.add + phase.plan.totals.update + Object.values(resolutions).filter((v) => v === 'incoming').length).toLocaleString()} records will be written.`}
                </span>
                <button type="button" className="btn btn-primary" onClick={apply}>
                  Merge backup
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="ds-warning" role="note">
                <TriangleAlert size={16} aria-hidden />
                <div className="grid gap-2">
                  <p>
                    Replace erases your current progress, notes, highlights, bookmarks, cards, review history and playground files on this device and loads the backup instead. This cannot be undone.
                  </p>
                  <button type="button" className="btn btn-secondary btn-sm justify-self-start" onClick={exportJson} disabled={busy !== null}>
                    <Download size={14} aria-hidden /> Download current data first
                  </button>
                </div>
              </div>
              <label className="ds-confirm">
                <input type="checkbox" checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />
                <span>I understand my current data on this device will be replaced.</span>
              </label>
              <div className="ds-review-foot">
                <span className="hint">{backupCounts(phase.backup).reduce((s, c) => s + c.count, 0).toLocaleString()} records will be loaded.</span>
                <button type="button" className="btn btn-danger" disabled={!confirmReplace} onClick={apply}>
                  Replace all data
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function fmtValue(v: unknown): string {
  if (v === undefined) return '—';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 160 ? `${s.slice(0, 159)}…` : s;
}

function ConflictRow({ c, choice, onChoose }: { c: Conflict; choice?: Choice; onChoose: (v: Choice) => void }) {
  const [open, setOpen] = useState(false);
  const lt = Number(c.local.updatedAt ?? 0);
  const it = Number(c.incoming.updatedAt ?? 0);
  const name = `conflict-${c.id}`;
  return (
    <li className="ds-conflict">
      <div className="ds-conflict-main">
        <div className="min-w-0">
          <p className="ds-conflict-label">
            <span className="badge badge-outline">{TABLE_LABELS[c.table]}</span>
            <span className="truncate">{c.label}</span>
          </p>
          <p className="hint">Differs in: {c.fields.join(', ')}</p>
        </div>
        <div className="segmented ds-choice" role="radiogroup" aria-label={`Resolve ${TABLE_LABELS[c.table]} “${c.label}”`}>
          <label>
            <input type="radio" name={name} checked={choice === 'local'} onChange={() => onChoose('local')} />
            This device{c.newest === 'local' && <span className="ds-newer">newer</span>}
          </label>
          <label>
            <input type="radio" name={name} checked={choice === 'incoming'} onChange={() => onChoose('incoming')} />
            Backup{c.newest === 'incoming' && <span className="ds-newer">newer</span>}
          </label>
        </div>
      </div>
      <button type="button" className="ds-diff-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <ChevronDown size={13} aria-hidden /> {open ? 'Hide' : 'Compare'} values
      </button>
      {open && (
        <div className="ds-diff">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">This device {lt ? `· ${new Date(lt).toLocaleString()}` : ''}</th>
                <th scope="col">Backup {it ? `· ${new Date(it).toLocaleString()}` : ''}</th>
              </tr>
            </thead>
            <tbody>
              {c.fields.map((f) => (
                <tr key={f}>
                  <th scope="row" className="font-mono">
                    {f}
                  </th>
                  <td data-chosen={choice === 'local' || undefined}>{fmtValue(c.local[f])}</td>
                  <td data-chosen={choice === 'incoming' || undefined}>{fmtValue(c.incoming[f])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}
