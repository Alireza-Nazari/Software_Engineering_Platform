/**
 * Hero card: "Continue where you left off" for a returning learner, "Start here" for a new one.
 * Owner: home.
 */
import { ArrowRight, Clock, Compass, History } from 'lucide-react';
import { href } from '../../lib/paths';
import type { MasteryLevel } from '../../contracts/lesson';
import { lastOpened, levelLabel, levelsById, nextLesson, nextStepFor, normalizeLevel } from './model';
import { useLearner } from './useLearner';
import { LevelTrack, relativeTime } from './ui';

export interface StartLesson {
  code: string;
  title: string;
  moduleTitle: string;
  minutes: number;
  stage: number;
  href: string;
  written: boolean;
}

interface Props {
  start: StartLesson;
  /** First complete lesson, offered as a second way in. */
  sample?: StartLesson;
  curriculumHref: string;
}

export default function ContinueCard({ start, sample, curriculumHref }: Props) {
  const state = useLearner();

  if (state.status === 'loading') {
    return (
      <div className="card home-continue" aria-busy="true" aria-label="Loading your progress">
        <span className="skeleton h-3 w-40" />
        <span className="skeleton h-6 w-4/5" />
        <span className="skeleton h-4 w-3/5" />
        <span className="skeleton h-9 w-44 mt-2" />
      </div>
    );
  }

  if (state.status !== 'ready') {
    return (
      <div className="card home-continue" data-stage={start.stage}>
        <p className="eyebrow inline-flex items-center gap-1.5">
          <Compass size={13} aria-hidden="true" /> Start here
        </p>
        <a className="home-continue-link" href={start.href}>
          <span className="flex items-center gap-2">
            <span className="stage-tile" aria-hidden="true">{start.stage}</span>
            <span className="code-chip">{start.code}</span>
            {!start.written && <span className="badge badge-outline">Not yet written</span>}
          </span>
          <span className="home-continue-title">{start.title}</span>
          <span className="text-sm text-fg-subtle inline-flex items-center gap-1.5">
            {start.moduleTitle} <span aria-hidden="true">·</span> <Clock size={12} aria-hidden="true" /> {start.minutes} min
          </span>
        </a>
        <div className="flex flex-wrap gap-2 pt-1">
          <a className="btn btn-primary" href={start.href}>
            Begin stage {start.stage} <ArrowRight size={15} aria-hidden="true" />
          </a>
          {sample ? (
            <a className="btn btn-secondary" href={sample.href} title={sample.title}>
              Try a finished lesson
            </a>
          ) : (
            <a className="btn btn-secondary" href={curriculumHref}>
              Browse curriculum
            </a>
          )}
        </div>
        {state.status === 'error' && (
          <p className="home-note" role="status">
            This browser is blocking local storage, so progress cannot be saved here. Lessons still work.
          </p>
        )}
      </div>
    );
  }

  const { snapshot, index } = state;
  const last = lastOpened(snapshot.progress);
  const lesson = last ? index.byId.get(last.lessonId) : undefined;
  if (!last || !lesson) {
    return (
      <div className="card home-continue">
        <p className="eyebrow">Start here</p>
        <a className="btn btn-primary self-start" href={start.href}>
          Begin with {start.code} <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>
    );
  }
  const levels = levelsById(snapshot.progress);
  const level: MasteryLevel = normalizeLevel(last.level);
  const done = level === 'proficient' || level === 'mastered' || !!last.markedDoneAt;
  const next = nextLesson(index.lessons, (id) => levels.get(id) ?? 'none', lesson);
  const primary = done && next ? next : lesson;

  return (
    <div className="card home-continue" data-stage={primary.stage}>
      <p className="eyebrow inline-flex items-center gap-1.5">
        <History size={13} aria-hidden="true" /> {done && next ? 'Up next' : 'Continue where you left off'}
      </p>
      <a className="home-continue-link" href={href(primary.path)}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="stage-tile" aria-hidden="true">{primary.stage}</span>
          <span className="code-chip">{primary.code}</span>
          {primary === lesson ? <span className="badge badge-accent">{levelLabel(level)}</span> : !primary.written && <span className="badge badge-outline">Not yet written</span>}
        </span>
        <span className="home-continue-title">{primary.title}</span>
        <span className="text-sm text-fg-subtle">
          {primary.moduleTitle}
          {primary === lesson ? ` · opened ${relativeTime(last.lastOpenedAt, snapshot.now)}` : ` · ${primary.minutes} min`}
        </span>
      </a>
      {primary === lesson && (
        <div className="flex flex-col gap-2">
          <LevelTrack level={level} />
          <p className="text-sm text-fg-muted leading-relaxed">{nextStepFor(level)}</p>
        </div>
      )}
      {primary !== lesson && <p className="text-sm text-fg-muted leading-relaxed">You finished {lesson.code} ({levelLabel(level)}). This is the next lesson in learning order.</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <a className="btn btn-primary" href={href(primary.path)}>
          {primary === lesson ? 'Resume lesson' : `Start ${primary.code}`} <ArrowRight size={15} aria-hidden="true" />
        </a>
        {primary === lesson && next && (
          <a className="btn btn-ghost" href={href(next.path)}>
            Then {next.code}
          </a>
        )}
      </div>
    </div>
  );
}

