/**
 * Compact lesson index shared between the build (src/pages/curriculum/lessons.json.ts) and the
 * dashboard islands. Islands never import the 600 KB plan; they fetch this ~80 KB file once
 * (and only when the learner has data). Pure module: safe for the browser and for tests.
 * Owner: home.
 */

export type WrittenFlag = 0 | 1 | 2; // 0 not yet written, 1 draft, 2 complete

/** [id, code, title, stage, moduleTitle, minutes, prerequisite indices, written] */
export type LessonTuple = [string, string, string, number, string, number, number[], WrittenFlag];

export interface LessonIndexFile {
  v: 1;
  stages: { n: number; dir: string; title: string }[];
  lessons: LessonTuple[];
}

export interface IndexLesson {
  index: number;
  id: string;
  code: string;
  title: string;
  stage: number;
  moduleTitle: string;
  minutes: number;
  prerequisites: string[];
  written: WrittenFlag;
  /** Path below the site base, e.g. "/learn/1-python/basics/integers/". */
  path: string;
}

export interface LessonIndex {
  stages: { n: number; dir: string; title: string }[];
  lessons: IndexLesson[];
  byId: Map<string, IndexLesson>;
}

export interface EncodableLesson {
  id: string;
  code: string;
  title: string;
  stage: number;
  moduleTitle: string;
  minutes: number;
  prerequisites: string[];
}

export function encodeLessonIndex(stages: LessonIndexFile['stages'], lessons: EncodableLesson[], written: Map<string, 'draft' | 'complete'>): LessonIndexFile {
  const pos = new Map(lessons.map((l, i) => [l.id, i]));
  return {
    v: 1,
    stages,
    lessons: lessons.map((l) => [
      l.id,
      l.code,
      l.title,
      l.stage,
      l.moduleTitle,
      l.minutes,
      l.prerequisites.map((p) => pos.get(p)).filter((i): i is number => i !== undefined),
      written.get(l.id) === 'complete' ? 2 : written.has(l.id) ? 1 : 0,
    ]),
  };
}

export function decodeLessonIndex(file: LessonIndexFile): LessonIndex {
  const dirs = new Map(file.stages.map((s) => [s.n, s.dir]));
  const ids = file.lessons.map((t) => t[0]);
  const lessons: IndexLesson[] = file.lessons.map((t, index) => {
    const [id, code, title, stage, moduleTitle, minutes, pre, written] = t;
    const [, mod, slug] = id.split('/');
    return {
      index,
      id,
      code,
      title,
      stage,
      moduleTitle,
      minutes,
      prerequisites: pre.map((i) => ids[i]!).filter(Boolean),
      written,
      path: `/learn/${dirs.get(stage) ?? stage}/${mod}/${slug}/`,
    };
  });
  return { stages: file.stages, lessons, byId: new Map(lessons.map((l) => [l.id, l])) };
}
