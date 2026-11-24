import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const directory = fileURLToPath(new URL(".", import.meta.url));
const mdx = readFileSync(new URL("../index.mdx", import.meta.url), "utf8");
const run = (name: string) => execFileSync(process.execPath, [name], { cwd: directory, encoding: "utf8" }).trimEnd();

// 1. Every file shown in the lesson matches the file on disk, and every recorded output matches a fresh run.
const labs = readdirSync(directory).filter((name) => name.endsWith("-lab.ts")).sort();
for (const name of [...labs, "fixture.ts", "app.tsx", "ui-optimistic.tsx"]) {
  assert.ok(mdx.includes(readFileSync(new URL(name, import.meta.url), "utf8").trimEnd()), `${name} differs from the lesson`);
}
for (const name of [...labs, "reach-check.ts"]) {
  const after = mdx.slice(mdx.indexOf(name === "reach-check.ts" ? "node reach-check.ts" : `title="${name}"`));
  const expected = after.match(/```output\n([\s\S]*?)\n```/)?.[1];
  assert.ok(expected, `${name} has no recorded output`);
  assert.equal(run(name), expected, `${name} output changed`);
}
console.log(`Lesson snippets match files; ${labs.length + 1} recorded outputs match execution.`);

// 2. Quiz output questions match real execution.
const quiz = parse(readFileSync(new URL("../quiz.yaml", import.meta.url), "utf8")) as {
  questions: { type: string; code?: string; options: { text: string; correct?: boolean }[] }[];
};
for (const question of quiz.questions.filter((item) => item.type === "output")) {
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", stripTypeScriptTypes(question.code!)], { encoding: "utf8" });
  assert.equal(output.trimEnd(), question.options.find((option) => option.correct)?.text);
}
console.log("Quiz output matches execution.");
