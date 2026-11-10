/**
 * Visual explanation of a lesson's mastery: the five levels with the evidence each requires,
 * which requirements are met, and what to do next. Used by the header badge popover and the
 * lesson-end evidence panel. Owner: data.
 */
import { Check, Circle, TrendingDown } from 'lucide-react';
import { MASTERY_LABELS } from '../../contracts/lesson';
import type { MasteryResult } from '../../lib/mastery';
import { levelIndex } from '../../lib/mastery';

export function MasteryLadder({ result, compact = false }: { result: MasteryResult; compact?: boolean }) {
  const current = levelIndex(result.level);
  return (
    <div className="dm-ladder" data-compact={compact || undefined}>
      {result.decayed && (
        <p className="dm-decay" role="note">
          <TrendingDown size={14} aria-hidden /> Lowered from {MASTERY_LABELS[result.earned]} because several of this lesson's cards lapsed recently.
        </p>
      )}
      <ol className="dm-ladder-list">
        {result.ladder.map((rung) => {
          const idx = levelIndex(rung.level);
          const state = idx <= current ? 'done' : idx === current + 1 ? 'next' : 'later';
          if (compact && state === 'later') return null;
          return (
            <li key={rung.level} className="dm-rung" data-state={state}>
              <span className="dm-rung-marker" aria-hidden>
                {state === 'done' ? <Check size={12} strokeWidth={3} /> : <Circle size={8} />}
              </span>
              <div className="dm-rung-body">
                <p className="dm-rung-title">
                  {MASTERY_LABELS[rung.level]}
                  <span className="sr-only">{state === 'done' ? ' (reached)' : state === 'next' ? ' (next level)' : ''}</span>
                  {state === 'next' && <span className="badge badge-accent dm-next-badge">Next</span>}
                </p>
                {(state !== 'done' || !compact) && (
                  <ul className="dm-reqs">
                    {rung.requirements.map((r) => (
                      <li key={r.id} data-met={r.met}>
                        <span className="dm-req-icon" aria-hidden>
                          {r.met ? <Check size={12} strokeWidth={2.5} /> : <span className="dm-req-dot" />}
                        </span>
                        <span>
                          {r.label}
                          <span className="sr-only">{r.met ? ': met' : ': not yet'}</span>
                          {r.detail && <span className="dm-req-detail"> · {r.detail}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function MasteryPips({ level }: { level: MasteryResult['level'] }) {
  const idx = levelIndex(level);
  return (
    <span className="mastery-pips" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} data-on={i <= idx} />
      ))}
    </span>
  );
}
