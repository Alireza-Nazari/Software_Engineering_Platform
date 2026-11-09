/**
 * Quick links for the Cmd-K palette: routes, stages and every planned lesson (with its
 * authoring status, so unwritten lessons are labelled "Planned" and ranked last).
 * Prerendered to /search/quick-links.json and fetched on the palette's first open.
 * Owner: discover.
 */
import { ROUTES } from '../../config/nav';
import { getStages, getAllLessons, STAGE_SHORT_TITLES, stageHref, lessonHref } from '../../lib/curriculum';
import { getWrittenLessons } from '../../lib/content/written';
import { href } from '../../lib/paths';
import type { QuickLink } from '../../components/search/types';

export async function GET() {
  const written = await getWrittenLessons();
  const links: QuickLink[] = [
    ...ROUTES.filter((r) => r.key !== 'offline').map(
      (r): QuickLink => ({ label: r.label, href: href(r.path), group: 'Go to', hint: r.description, icon: r.icon, ...(r.shortcut ? { shortcut: r.shortcut } : {}) }),
    ),
    ...getStages().map((s): QuickLink => ({ label: `Stage ${s.number} · ${STAGE_SHORT_TITLES[s.number]}`, href: stageHref(s), group: 'Stage', hint: s.objective, stage: s.number })),
    ...getAllLessons().map(
      (l): QuickLink => ({
        label: l.title,
        href: lessonHref(l),
        group: 'Lesson',
        hint: l.moduleTitle,
        id: l.id,
        code: l.code,
        stage: l.stage,
        status: written.get(l.id) ?? 'missing',
      }),
    ),
  ];
  return new Response(JSON.stringify(links), { headers: { 'Content-Type': 'application/json' } });
}
