/**
 * Decorates server-rendered lesson elements with the learner's mastery level:
 *   [data-ml-id="<lessonId>"]            gets data-level="<level>"
 *     [data-ml-badge] (inside, hidden)   becomes a visible level badge
 * Used by stage, module and project pages. Touches nothing for a new learner. Owner: home.
 */
import { MASTERY_LABELS } from '../../contracts/lesson';
import { normalizeLevel } from './model';

export async function overlayMastery(root: ParentNode = document): Promise<void> {
  const els = [...root.querySelectorAll<HTMLElement>('[data-ml-id]')];
  if (!els.length) return;
  try {
    const { getDB } = await import('../../lib/db');
    const progress = await getDB().progress.toArray();
    if (!progress.length) return;
    const levels = new Map(progress.map((p) => [p.lessonId, normalizeLevel(p.level)]));
    for (const el of els) {
      const l = levels.get(el.dataset.mlId!);
      if (!l || l === 'none') continue;
      el.dataset.level = l;
      const title = el.getAttribute('title');
      if (title && !title.includes(' · ')) el.setAttribute('title', `${title} · ${MASTERY_LABELS[l]}`);
      const badge = el.querySelector<HTMLElement>('[data-ml-badge]');
      if (badge) {
        badge.dataset.level = l;
        badge.textContent = MASTERY_LABELS[l];
        badge.hidden = false;
      }
    }
  } catch {
    /* IndexedDB unavailable: pages stay fully usable without the overlay. */
  }
}
