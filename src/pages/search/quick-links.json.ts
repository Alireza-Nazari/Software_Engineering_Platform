/**
 * Quick links for the Cmd-K palette: routes, stages and every planned lesson.
 * OWNER: discover (extend in place). Prerendered to /search/quick-links.json.
 */
import { ROUTES } from '../../config/nav';
import { getStages, getAllLessons, STAGE_SHORT_TITLES, stageHref, lessonHref } from '../../lib/curriculum';
import { href } from '../../lib/paths';
import type { QuickLink } from '../../components/search/types';

export function GET() {
  const links: QuickLink[] = [
    ...ROUTES.filter((r) => r.key !== 'offline').map((r) => ({ label: r.label, href: href(r.path), group: 'Go to', hint: r.description })),
    ...getStages().map((s) => ({ label: `Stage ${s.number} · ${STAGE_SHORT_TITLES[s.number]}`, href: stageHref(s), group: 'Stage', hint: s.objective })),
    ...getAllLessons().map((l) => ({ label: l.title, href: lessonHref(l), group: 'Lesson', hint: l.code })),
  ];
  return new Response(JSON.stringify(links), { headers: { 'Content-Type': 'application/json' } });
}
