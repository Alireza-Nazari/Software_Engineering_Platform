/** Types for coverage/plan.json and coverage/syllabus.json (produced by `npm run syllabus`). Owner: foundation. */

export interface PlanLesson {
  id: string; // s1/basics/integers
  code: string; // 1.01.04
  slug: string;
  title: string;
  stage: number;
  stageDir: string; // 1-python
  module: string; // basics
  moduleTitle: string;
  moduleIndex: number;
  order: number; // order within module, 1-based
  syllabusModule: string; // S1-M01
  minutes: number;
  origin: 'roadmap' | 'additional' | 'advanced';
  golden: boolean;
  provisional: boolean;
  prerequisites: string[];
  items: string[]; // syllabus record ids (primary assignment)
  awareness: boolean;
}

export interface PlanModule {
  slug: string;
  title: string;
  index: number;
  syllabusModule: string;
  lessons: string[];
}

export interface PlanStage {
  number: number;
  dir: string;
  title: string;
  objective: string;
  syllabusTitle: string;
  weeks: string | null;
  core: string | null;
  project: string | null;
  provisional: boolean;
  modules: PlanModule[];
}

export interface Plan {
  generated: string;
  syllabusSha256: string;
  stages: PlanStage[];
  lessons: PlanLesson[];
}

export interface SyllabusItem {
  id: string;
  stage: number;
  module: string;
  parent?: string;
  label?: string | null;
  text: string;
  raw: string;
  awareness: boolean;
  bullet?: number;
  line: number;
  children?: string[];
}
