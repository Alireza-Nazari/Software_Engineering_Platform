// Run locally with the repository's installed dependencies and Node.js 26.8.1.
// Example: node check-answer.mjs load-title answer.mjs
import { readFileSync } from "node:fs";
import { parse } from "yaml";

const [exerciseId, answerPath] = process.argv.slice(2);
if (!exerciseId || !answerPath) {
  throw new Error("Usage: node check-answer.mjs EXERCISE_ID ANSWER_FILE");
}
const data = parse(readFileSync(new URL("./exercises.yaml", import.meta.url), "utf8"));
const exercise = data.exercises.find((item) => item.id === exerciseId);
if (!exercise?.tests) throw new Error("No coding tests for " + exerciseId);
const answer = readFileSync(answerPath, "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
// The learner's trusted local code runs in the same scope as its assertion tests.
await new AsyncFunction(answer + "\n" + exercise.tests)();
console.log(exerciseId + ": all tests passed");
