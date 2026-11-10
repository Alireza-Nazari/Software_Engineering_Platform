export const meta = {
  name: 'plan-stages-2-9',
  description: 'Hand-design the lesson plans for Stages 2-9 in parallel (one worktree and branch per stage)',
  phases: [{ title: 'Plan', detail: 'one planner per stage, coverage/plan/stage-N.yaml only' }],
}
const REPO = '/Users/alireza/Coding/Software_Engineering'
const SCHEMA = { type: 'object', properties: {
  stage: { type: 'number' }, branch: { type: 'string' }, modules: { type: 'number' }, lessons: { type: 'number' },
  validated: { type: 'boolean' }, notes: { type: 'string' } }, required: ['stage', 'branch', 'lessons', 'validated', 'notes'] }
phase('Plan')
const stages = [2, 3, 4, 5, 6, 7, 8, 9]
const res = await parallel(stages.map((n) => async () => {
  const prompt = `You are a curriculum architect for SE Academy (spec: ${REPO}/SPEC.md, read Parts 2, 3, 5 and 6 at least). You run in an isolated git worktree (your cwd), not in ${REPO}.
Setup: \`ln -s ${REPO}/node_modules node_modules\`; branch \`team/plan-s${n}\` (create it; if it already exists and is free, check it out and continue; if checked out elsewhere, use team/plan-s${n}-r from it).
TASK: hand-design coverage/plan/stage-${n}.yaml, replacing the provisional auto-plan for Stage ${n}. Study coverage/plan/stage-0.yaml and stage-1.yaml (format, ref syntax: ID or ID#n for the n-th sub-item; listing a parent assigns it plus all unassigned sub-items), scripts/build-plan.mjs, and every Stage ${n} record in coverage/syllabus.json together with the Stage ${n} section of syllabus/concept-map.md.
Design modules (the syllabus bold sub-headings, possibly split when large) and lessons that a professor would teach: one concept or a tightly related group per lesson, ordered so each adds one new idea, honest minutes (15-60), awareness-only lessons short, prerequisites (prereq: [slug or full id]) where the default "previous lesson" is wrong, cross-stage prerequisites by full id (s1/... etc.) where needed, origin: additional for genuinely essential extra lessons you add (clearly labeled), golden: false. Titles specific and descriptive like Stage 1's. Every Stage ${n} syllabus record must be assigned exactly once.
Validate: \`node scripts/build-plan.mjs\` must print no PLAN ERRORS. Then \`git checkout coverage/plan.json\` (do NOT commit plan.json; the integrator regenerates it) and commit ONLY coverage/plan/stage-${n}.yaml with a message ending "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>". Return the structured result.`
  for (let a = 1; a <= 5; a++) {
    const r = await agent(a === 1 ? prompt : prompt + '\nNOTE: a previous attempt died; continue from any committed work on the branch.', { label: `plan-stage-${n}${a > 1 ? ` (retry ${a - 1})` : ''}`, phase: 'Plan', schema: SCHEMA, isolation: 'worktree' })
    if (r) return r
  }
  return { stage: n, branch: `team/plan-s${n}`, lessons: 0, validated: false, notes: 'failed after 5 attempts' }
}))
return res
