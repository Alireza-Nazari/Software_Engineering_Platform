/**
 * The evolving capstone, stage by stage (SPEC Part 11). Milestones here are taken verbatim
 * from the SPEC's per-stage deliverables; a written project guide in
 * content/projects/<slug>/index.mdx (kind: capstone) replaces them with its own milestones and
 * acceptance criteria. Ids are stable: progress is stored as MilestoneRecord
 * "<projectId>/<milestoneId>". Build-time and browser safe (no imports). Owner: home.
 */

export interface CapstoneMilestone {
  id: string;
  title: string;
  acceptance?: string[];
}

export interface CapstoneStage {
  stage: number;
  /** Project id used for milestone records and the /projects/<slug>/ route. */
  slug: string;
  title: string;
  /** The SPEC Part 11 line for this stage. */
  summary: string;
  milestones: CapstoneMilestone[];
}

export const CAPSTONE: CapstoneStage[] = [
  {
    stage: 0,
    slug: 'capstone-s0',
    title: 'Repository and workflow',
    summary: 'Repository, environment, Git workflow, README.',
    milestones: [
      { id: 'repository', title: 'Create the project repository' },
      { id: 'environment', title: 'Set up a reproducible development environment' },
      { id: 'git-workflow', title: 'Work in branches with meaningful commits' },
      { id: 'readme', title: 'Write the README' },
    ],
  },
  {
    stage: 1,
    slug: 'capstone-s1',
    title: 'Python CLI application',
    summary: 'A Python CLI app with SQLite/JSON storage, 80% test coverage, published as a package.',
    milestones: [
      { id: 'cli', title: 'Build the command-line interface' },
      { id: 'storage', title: 'Persist data in SQLite and JSON' },
      { id: 'coverage', title: 'Reach 80% test coverage' },
      { id: 'package', title: 'Publish it as a package' },
    ],
  },
  {
    stage: 2,
    slug: 'capstone-s2',
    title: 'Data-structures library and route finder',
    summary: 'A data-structures library and a graph route finder, benchmarked against built-ins; 150 practice problems.',
    milestones: [
      { id: 'library', title: 'Implement the data-structures library' },
      { id: 'route-finder', title: 'Build the graph route finder' },
      { id: 'benchmarks', title: 'Benchmark against the built-ins' },
      { id: 'problems', title: 'Solve 150 practice problems' },
    ],
  },
  {
    stage: 3,
    slug: 'capstone-s3',
    title: 'Async crawler and raw-socket HTTP server',
    summary: 'An async crawler and an HTTP server built from raw sockets.',
    milestones: [
      { id: 'crawler', title: 'Write the async crawler' },
      { id: 'http-server', title: 'Build an HTTP server from raw sockets' },
    ],
  },
  {
    stage: 4,
    slug: 'capstone-s4',
    title: 'Postgres, migrations and cache',
    summary: 'The app moved onto Postgres with Alembic and a Redis cache, plus a schema document.',
    milestones: [
      { id: 'postgres', title: 'Move the app onto Postgres' },
      { id: 'alembic', title: 'Manage the schema with Alembic migrations' },
      { id: 'redis', title: 'Add a Redis cache' },
      { id: 'schema-doc', title: 'Write the schema document' },
    ],
  },
  {
    stage: 5,
    slug: 'capstone-s5',
    title: 'Multi-user SaaS application',
    summary: 'A multi-user SaaS app with authentication (OAuth), APIs, a real-time feature, a React/TS frontend, CI, deployed.',
    milestones: [
      { id: 'auth', title: 'Multi-user authentication with OAuth' },
      { id: 'api', title: 'Design and build the APIs' },
      { id: 'realtime', title: 'Ship a real-time feature' },
      { id: 'frontend', title: 'Build the React and TypeScript frontend' },
      { id: 'ci', title: 'Run tests in CI' },
      { id: 'deploy', title: 'Deploy it' },
    ],
  },
  {
    stage: 6,
    slug: 'capstone-s6',
    title: 'Modular monolith',
    summary: 'The same app refactored into a modular monolith, with domain tests that run without a database.',
    milestones: [
      { id: 'modules', title: 'Refactor into a modular monolith' },
      { id: 'domain-tests', title: 'Domain tests that run without a database' },
    ],
  },
  {
    stage: 7,
    slug: 'capstone-s7',
    title: 'Cloud, everything as code',
    summary: 'Containerized, everything as code, deployed to the cloud with CI/CD, dashboards and a runbook.',
    milestones: [
      { id: 'containers', title: 'Containerize the application' },
      { id: 'iac', title: 'Describe the infrastructure as code' },
      { id: 'cicd', title: 'Deploy to the cloud through CI/CD' },
      { id: 'dashboards', title: 'Build monitoring dashboards' },
      { id: 'runbook', title: 'Write the runbook' },
    ],
  },
  {
    stage: 8,
    slug: 'capstone-s8',
    title: 'Event-driven services',
    summary: 'Evolved into 3–5 event-driven services (one written in Go), plus 20 system designs.',
    milestones: [
      { id: 'services', title: 'Split into 3–5 event-driven services' },
      { id: 'go-service', title: 'Write one service in Go' },
      { id: 'system-designs', title: 'Complete 20 system designs' },
    ],
  },
  {
    stage: 9,
    slug: 'capstone-s9',
    title: 'Professional delivery and portfolio',
    summary: 'Professional delivery practices, five merged open-source PRs, and a portfolio of three projects.',
    milestones: [
      { id: 'delivery', title: 'Adopt professional delivery practices' },
      { id: 'open-source', title: 'Get five open-source pull requests merged' },
      { id: 'portfolio', title: 'Publish a portfolio of three projects' },
    ],
  },
];

export function capstoneForStage(stage: number): CapstoneStage | undefined {
  return CAPSTONE.find((c) => c.stage === stage);
}
