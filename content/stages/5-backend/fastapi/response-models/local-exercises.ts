import YAML from 'yaml';
import { exercisesFileSchema } from '../../../../../src/lib/content/schema';
import source from './exercises.yaml?raw';

// Keep executable tests in YAML and the downloadable checker. The browser has
// no FastAPI runtime, so render local work with submit/compare self-assessment.
export const localExercises = exercisesFileSchema.parse(YAML.parse(source)).exercises.map(
  (exercise) => ({ ...exercise, tests: undefined }),
);
