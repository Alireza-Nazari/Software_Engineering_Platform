/**
 * Create / edit a card in a native modal <dialog> (focus trap and Escape for free).
 * Front/back accept a small Markdown subset with a live preview. Lesson cards can be
 * reverted to the published text. OWNER: review.
 */
import { useEffect, useRef, useState } from 'react';
import { Eye, PenLine, RotateCcw, X } from 'lucide-react';
import type { FlashcardRecord } from '../../../lib/db/schema';
import { parseTags, validateDraft, type CardDraft, type DraftErrors } from '../../../lib/srs/cards';
import { renderCardMarkdown } from '../../../lib/srs/markdown';
import type { DeckLesson } from '../../../lib/srs/types';

export interface EditorTarget {
  mode: 'create' | 'edit';
  card?: FlashcardRecord;
}

export default function CardEditor({
  target,
  lessons,
  onClose,
  onSave,
  onRevert,
}: {
  target: EditorTarget | null;
  lessons: DeckLesson[];
  onClose: () => void;
  onSave: (draft: CardDraft, card?: FlashcardRecord) => Promise<void>;
  onRevert?: (card: FlashcardRecord) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [tags, setTags] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [preview, setPreview] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (target) {
      const c = target.card;
      setFront(c?.front ?? '');
      setBack(c?.back ?? '');
      setTags((c?.tags ?? []).filter((t) => t !== 'key-point').join(', '));
      setLessonId(c?.lessonId ?? '');
      setPreview(false);
      setErrors({});
      setFailed(false);
      if (!d.open) d.showModal();
      requestAnimationFrame(() => frontRef.current?.focus());
    } else if (d.open) d.close();
  }, [target]);

  const card = target?.card;
  const isLesson = card?.source === 'lesson';

  async function submit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const keep = (card?.tags ?? []).includes('key-point') ? ['key-point'] : [];
    const draft: CardDraft = { front, back, tags: [...keep, ...parseTags(tags).filter((t) => t !== 'key-point')], lessonId: isLesson ? card?.lessonId : lessonId || undefined };
    const errs = validateDraft(draft);
    setErrors(errs);
    if (errs.front || errs.back) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(draft, card);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={ref} className="card-editor" aria-labelledby="card-editor-title" onClose={onClose} onCancel={onClose}>
      <form onSubmit={submit} className="card-editor-form" noValidate>
        <header className="card-editor-head">
          <h2 id="card-editor-title" className="text-md font-semibold text-fg">
            {target?.mode === 'create' ? 'New card' : isLesson ? 'Edit lesson card' : 'Edit card'}
          </h2>
          <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden />
          </button>
        </header>
        <div className="card-editor-body">
          {isLesson && <p className="hint">Your edits are kept when the lesson is updated. You can revert to the lesson text at any time.</p>}
          <div className="segmented self-start" role="group" aria-label="Editor mode">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
              <PenLine size={13} aria-hidden /> Write
            </button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
              <Eye size={13} aria-hidden /> Preview
            </button>
          </div>
          {preview ? (
            <div className="card-editor-preview">
              <span className="eyebrow">Question</span>
              <div className="card-face" dangerouslySetInnerHTML={{ __html: renderCardMarkdown(front) || '<p class="hint">Empty</p>' }} />
              <hr className="divider" />
              <span className="eyebrow">Answer</span>
              <div className="card-face" dangerouslySetInnerHTML={{ __html: renderCardMarkdown(back) || '<p class="hint">Empty</p>' }} />
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="card-front">
                  Question
                </label>
                <textarea id="card-front" ref={frontRef} className="textarea" rows={3} value={front} onChange={(e) => setFront(e.target.value)} aria-invalid={!!errors.front} aria-describedby={errors.front ? 'card-front-err' : 'card-md-hint'} />
                {errors.front && (
                  <p id="card-front-err" className="field-error" role="alert">
                    {errors.front}
                  </p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="card-back">
                  Answer
                </label>
                <textarea id="card-back" className="textarea" rows={4} value={back} onChange={(e) => setBack(e.target.value)} aria-invalid={!!errors.back} aria-describedby={errors.back ? 'card-back-err' : 'card-md-hint'} />
                {errors.back && (
                  <p id="card-back-err" className="field-error" role="alert">
                    {errors.back}
                  </p>
                )}
              </div>
              <p id="card-md-hint" className="hint">
                Supports <code className="code-chip">`code`</code>, **bold**, *italic*, lists and ``` fenced code.
              </p>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="card-tags">
                Tags <span className="hint">(comma separated)</span>
              </label>
              <input id="card-tags" className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="python, aliasing" />
            </div>
            {!isLesson && (
              <div>
                <label className="label" htmlFor="card-lesson">
                  Lesson <span className="hint">(optional)</span>
                </label>
                <select id="card-lesson" className="select" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
                  <option value="">None</option>
                  {lessons.map((l) => (
                    <option key={l.lessonId} value={l.lessonId}>
                      {l.code} {l.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {failed && (
            <p className="field-error" role="alert">
              The card could not be saved (browser storage is unavailable).
            </p>
          )}
        </div>
        <footer className="card-editor-foot">
          {isLesson && card?.edited && onRevert ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await onRevert(card);
                onClose();
              }}
            >
              <RotateCcw size={13} aria-hidden /> Revert to lesson text
            </button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {target?.mode === 'create' ? 'Add card' : 'Save'}
            </button>
          </span>
        </footer>
      </form>
    </dialog>
  );
}
