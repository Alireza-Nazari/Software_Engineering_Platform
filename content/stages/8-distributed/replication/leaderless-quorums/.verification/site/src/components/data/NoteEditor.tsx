/**
 * Markdown note editor with Write / Preview, title, tags and autosave. Shared by the lesson
 * notes drawer and the Knowledge Base. Notes never leave the device. Owner: data.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { NoteRecord } from '../../lib/db/schema';
import { renderMarkdown } from '../../lib/notes/markdown';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface NoteEditorProps {
  note: NoteRecord;
  /** Context line under the title (lesson / section). */
  context?: React.ReactNode;
  onDelete: (note: NoteRecord) => void;
  autoFocus?: boolean;
}

export function NoteEditor({ note, context, onDelete, autoFocus }: NoteEditorProps) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [tags, setTags] = useState(note.tags.map((t) => `#${t}`).join(' '));
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [save, setSave] = useState<SaveState>('idle');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ title, body, tags });
  latest.current = { title, body, tags };
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Reset when switching to another note.
  useEffect(() => {
    setTitle(note.title);
    setBody(note.body);
    setTags(note.tags.map((t) => `#${t}`).join(' '));
    setSave('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id]);

  useEffect(() => {
    if (autoFocus) bodyRef.current?.focus();
  }, [autoFocus, note.id]);

  async function persist() {
    window.clearTimeout(timer.current);
    setSave('saving');
    try {
      const { updateNote, parseTags } = await import('../../lib/notes');
      const v = latest.current;
      await updateNote(note.id, { title: v.title.trim(), body: v.body, tags: parseTags(v.tags) });
      setSave('saved');
    } catch {
      setSave('error');
    }
  }

  function schedule() {
    setSave('dirty');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(persist, 700);
  }

  // Flush pending edits when the editor unmounts (drawer closed, note switched).
  useEffect(
    () => () => {
      if (timer.current !== undefined) {
        window.clearTimeout(timer.current);
        const v = latest.current;
        import('../../lib/notes')
          .then(({ updateNote, parseTags }) => updateNote(note.id, { title: v.title.trim(), body: v.body, tags: parseTags(v.tags) }))
          .catch(() => undefined);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [note.id],
  );

  const preview = useMemo(() => (mode === 'preview' ? renderMarkdown(body) : ''), [mode, body]);
  const statusText = { idle: 'Stored on this device', dirty: 'Unsaved changes', saving: 'Saving…', saved: 'Saved on this device', error: 'Could not save — storage unavailable' }[save];

  return (
    <div className="dn-editor">
      <input
        className="dn-title-input"
        value={title}
        placeholder="Untitled note"
        aria-label="Note title"
        onChange={(e) => {
          setTitle(e.target.value);
          schedule();
        }}
        onBlur={() => save === 'dirty' && persist()}
      />
      {context && <div className="dn-context">{context}</div>}
      <div className="dn-editor-bar">
        <div className="segmented" role="group" aria-label="Editor mode">
          <button type="button" aria-pressed={mode === 'write'} onClick={() => setMode('write')}>
            Write
          </button>
          <button type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>
            Preview
          </button>
        </div>
        <span className="hint">Markdown</span>
      </div>
      {mode === 'write' ? (
        <textarea
          ref={bodyRef}
          className="textarea dn-body"
          value={body}
          placeholder={'Write in Markdown.\n\n- **bold**, *italic*, `code`\n- ```python fenced blocks```\n- > quotes and [links](https://…)'}
          aria-label="Note (Markdown)"
          onChange={(e) => {
            setBody(e.target.value);
            schedule();
          }}
          onBlur={() => save === 'dirty' && persist()}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
              e.preventDefault();
              void persist();
            }
          }}
        />
      ) : (
        <div className="dn-preview dn-md" tabIndex={0} aria-label="Preview">
          {body.trim() ? <div dangerouslySetInnerHTML={{ __html: preview }} /> : <p className="hint">Nothing to preview yet.</p>}
        </div>
      )}
      <label className="dn-tags">
        <span className="label">Tags</span>
        <input
          className="input"
          value={tags}
          placeholder="#recursion #interview"
          onChange={(e) => {
            setTags(e.target.value);
            schedule();
          }}
          onBlur={() => save === 'dirty' && persist()}
        />
      </label>
      <div className="dn-editor-foot">
        <span className="hint dn-save" role="status" data-state={save}>
          {statusText}
        </span>
        <button type="button" className="btn btn-ghost btn-sm dn-delete" onClick={() => onDelete(note)}>
          <Trash2 size={14} aria-hidden /> Delete
        </button>
      </div>
    </div>
  );
}
