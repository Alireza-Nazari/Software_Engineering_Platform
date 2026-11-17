// Run a saved JavaScript attempt against this lesson's tests, or verify its fixtures.
// This checker reads files and evaluates code in a fresh context; it writes no files.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Script, createContext } from 'node:vm';
import YAML from 'yaml';

interface Exercise {
  id: string;
  lang?: string;
  starter?: string;
  solution?: string;
  tests?: string;
}

const source = readFileSync(new URL('./exercises.yaml', import.meta.url), 'utf8');
const { exercises } = YAML.parse(source) as { exercises: Exercise[] };
const executable = exercises.filter((exercise) => exercise.lang === 'ts' && exercise.tests);

function check(exercise: Exercise, code: string): string | null {
  try {
    const script = new Script(`${code}\n${exercise.tests}`, { filename: `${exercise.id}.js` });
    script.runInContext(createContext({ console }), { timeout: 2000 });
    return null;
  } catch (error) {
    // Errors originate in another VM context, so do not use instanceof Error.
    return String(error);
  }
}

const [mode, attemptPath] = process.argv.slice(2);
if (mode === '--verify') {
  let failures = 0;
  for (const exercise of executable) {
    if (!exercise.solution || !exercise.starter) {
      console.error(`FAIL ${exercise.id}: missing solution or starter`);
      failures++;
      continue;
    }
    const solutionError = check(exercise, exercise.solution);
    const starterError = check(exercise, exercise.starter);
    if (solutionError || !starterError) {
      console.error(`FAIL ${exercise.id}: ${solutionError ?? 'starter unexpectedly passed'}`);
      failures++;
    } else {
      console.log(`PASS ${exercise.id}: solution passes; starter fails`);
    }
  }
  process.exitCode = failures ? 1 : 0;
} else {
  const exercise = executable.find((item) => item.id === mode);
  if (!exercise || !attemptPath) {
    console.error(`Usage: node ${fileURLToPath(import.meta.url)} <exercise-id> <attempt.js>`);
    console.error(`Exercise ids: ${executable.map((item) => item.id).join(', ')}`);
    console.error('Use --verify to check the supplied solutions and starters.');
    process.exitCode = 1;
  } else {
    try {
      const error = check(exercise, readFileSync(attemptPath, 'utf8'));
      console.log(error ? `FAIL ${exercise.id}: ${error}` : `PASS ${exercise.id}`);
      process.exitCode = error ? 1 : 0;
    } catch (error) {
      console.error(String(error));
      process.exitCode = 1;
    }
  }
}
