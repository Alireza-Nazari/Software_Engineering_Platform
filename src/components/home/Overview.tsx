/**
 * Dashboard KPI strip. New learner: the curriculum at a glance. Returning learner: overall
 * mastery-weighted progress, lessons in progress, proficient-or-better, reviews due, streak.
 * Owner: home.
 */
import { activitySummary, countLevels, dueSummary, formatMinutes, formatPercent, levelRank, levelsById } from './model';
import { useLearner } from './useLearner';

export interface CurriculumFacts {
  stages: number;
  modules: number;
  lessons: number;
  written: number;
  hours: string;
  items: number;
}

interface Stat {
  label: string;
  value: string;
  of?: string;
  hint?: string;
  bar?: number;
}

export default function Overview({ facts }: { facts: CurriculumFacts }) {
  const state = useLearner();
  let stats: Stat[];
  let heading: string;
  if (state.status === 'ready') {
    const { snapshot, index } = state;
    const levels = levelsById(snapshot.progress);
    const all = countLevels(index.lessons.map((l) => l.id), levels);
    const started = snapshot.progress.length;
    const strong = snapshot.progress.filter((p) => levelRank(levels.get(p.lessonId) ?? 'none') >= levelRank('proficient')).length;
    const due = dueSummary(snapshot.flashcards, snapshot.now, snapshot.newCardsPerDay);
    const act = activitySummary(snapshot.activity, snapshot.now, snapshot.goalMinutes, 1);
    heading = 'Your progress';
    stats = [
      { label: 'Overall mastery', value: formatPercent(all.score), hint: 'Weighted by evidence level', bar: all.score },
      { label: 'Lessons started', value: String(started), of: `/ ${facts.lessons}` },
      { label: 'Proficient or better', value: String(strong), hint: strong ? `${all.counts.mastered} mastered` : 'Quiz, exercises and checklist' },
      { label: 'Reviews due today', value: String(due.due), hint: due.fresh ? `+ ${due.fresh} new cards available` : 'No new cards waiting' },
      { label: 'Day streak', value: String(act.streak), hint: `${formatMinutes(act.weekMinutes)} this week` },
    ];
  } else {
    heading = 'The academy at a glance';
    stats = [
      { label: 'Stages', value: String(facts.stages), hint: `${facts.modules} modules` },
      { label: 'Lessons planned', value: String(facts.lessons) },
      { label: 'Lessons written', value: String(facts.written), of: `/ ${facts.lessons}` },
      { label: 'Syllabus items', value: facts.items.toLocaleString('en-US'), hint: 'Each mapped to a lesson' },
      { label: 'Estimated study time', value: facts.hours },
    ];
  }
  const loading = state.status === 'loading';
  return (
    <section aria-label={heading} aria-busy={loading || undefined}>
      <h2 className="sr-only">{heading}</h2>
      <dl className="stat-row home-stats">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <dt className="stat-label order-2">{s.label}</dt>
            <dd className="order-1">
              <span className="stat-value">
                {s.value}
                {s.of && <span className="home-stat-of"> {s.of}</span>}
              </span>
            </dd>
            {s.bar !== undefined && (
              <dd className="order-3 progress mt-1" aria-hidden="true">
                <span style={{ ['--value' as string]: `${Math.max(s.bar * 100, s.bar > 0 ? 1 : 0)}%` }} />
              </dd>
            )}
            {s.hint && <dd className="order-4 home-stat-hint">{s.hint}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
