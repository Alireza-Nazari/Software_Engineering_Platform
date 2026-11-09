/**
 * Settings → Danger zone: reset learning progress only, or erase everything on this device.
 * Both need the learner to type a confirmation word in a modal dialog; a backup download is
 * offered first. Owner: data.
 */
import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import type { ResetScope } from '../../../lib/backup';
import { SITE } from '../../../config/site';
import { announce } from '../hooks';
import '../data.css';
import '../data-pages.css';

const COPY: Record<ResetScope, { title: string; body: string; word: string; button: string }> = {
  progress: {
    title: 'Reset learning progress',
    body: 'Clears lesson progress, mastery evidence, quiz and exercise attempts, daily activity and project milestones. Notes, highlights, bookmarks, flashcards, review history, playground files and settings are kept.',
    word: 'reset',
    button: 'Reset progress',
  },
  all: {
    title: 'Erase all data on this device',
    body: 'Deletes everything the academy stored in this browser: progress, notes, highlights, bookmarks, flashcards, reviews, playground files, settings and appearance preferences. Offline files stay cached.',
    word: 'erase',
    button: 'Erase everything',
  },
};

export default function ResetSettings({ contentVersion }: { contentVersion: string }) {
  const [scope, setScope] = useState<ResetScope | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (scope && !d.open) d.showModal();
    if (!scope && d.open) d.close();
  }, [scope]);

  function open(s: ResetScope, btn: HTMLButtonElement) {
    opener.current = btn;
    setTyped('');
    setDone(null);
    setScope(s);
  }
  function close() {
    setScope(null);
    opener.current?.focus();
  }

  async function confirm() {
    if (!scope || typed.trim().toLowerCase() !== COPY[scope].word) return;
    setBusy(true);
    try {
      const { resetData } = await import('../../../lib/backup');
      await resetData(scope);
      if (scope === 'all') {
        try {
          for (const k of Object.values(SITE.storage)) localStorage.removeItem(k);
        } catch {
          /* ignore */
        }
      }
      const msg = scope === 'all' ? 'All data on this device was erased.' : 'Learning progress was reset.';
      setDone(msg);
      announce(msg);
      close();
    } finally {
      setBusy(false);
    }
  }

  async function backupFirst() {
    const { downloadBackup } = await import('../../../lib/backup');
    await downloadBackup(contentVersion);
    announce('Backup downloaded');
  }

  const c = scope ? COPY[scope] : null;

  return (
    <div className="ds-stack">
      <div className="ds-danger-row">
        <div className="grid gap-1">
          <p className="ds-tile-title">{COPY.progress.title}</p>
          <p className="hint">Start the curriculum again while keeping your notes and cards.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={(e) => open('progress', e.currentTarget)}>
          <RotateCcw size={14} aria-hidden /> Reset progress…
        </button>
      </div>
      <div className="ds-danger-row">
        <div className="grid gap-1">
          <p className="ds-tile-title">{COPY.all.title}</p>
          <p className="hint">Remove every trace of your learning from this browser.</p>
        </div>
        <button type="button" className="btn btn-danger btn-sm" onClick={(e) => open('all', e.currentTarget)}>
          <Trash2 size={14} aria-hidden /> Erase everything…
        </button>
      </div>
      {done && (
        <p className="ds-message" data-tone="success" role="status">
          {done}
        </p>
      )}

      <dialog
        ref={dialog}
        className="ds-dialog"
        aria-labelledby="ds-reset-title"
        aria-describedby="ds-reset-body"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        {c && (
          <form
            method="dialog"
            className="ds-dialog-body"
            onSubmit={(e) => {
              e.preventDefault();
              void confirm();
            }}
          >
            <h2 id="ds-reset-title" className="text-lg font-semibold text-fg">
              {c.title}
            </h2>
            <p id="ds-reset-body" className="text-ui text-fg-muted leading-relaxed">
              {c.body} This cannot be undone.
            </p>
            <button type="button" className="btn btn-secondary btn-sm justify-self-start" onClick={backupFirst}>
              <Download size={14} aria-hidden /> Download a backup first
            </button>
            <label className="grid gap-1">
              <span className="label">
                Type <span className="code-chip">{c.word}</span> to confirm
              </span>
              <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus />
            </label>
            <div className="ds-dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={close}>
                Cancel
              </button>
              <button type="submit" className="btn btn-danger" disabled={busy || typed.trim().toLowerCase() !== c.word}>
                {busy ? 'Working…' : c.button}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
