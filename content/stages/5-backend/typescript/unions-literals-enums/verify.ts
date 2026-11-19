// Lesson-local verification. Run from any directory with Node.js 26 and the repo dependencies.
// Compilation and execution use memory only; this script writes no generated files.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { format } from "node:util";
import ts from "typescript";
import YAML from "yaml";
import { transform } from "sucrase";

const lessonDir = dirname(fileURLToPath(import.meta.url));
const read = (file: string): string => readFileSync(resolve(lessonDir, file), "utf8");
const normalize = (text: string): string => text.trim().replace(/\r\n/g, "\n");

type Exercise = {
  id: string;
  lang?: string;
  prompt: string;
  starter?: string;
  solution?: string;
  tests?: string;
};
type Question = {
  id: string;
  type: string;
  lang?: string;
  code?: string;
  options?: { text: string; correct?: boolean }[];
};
type Fence = { lang: string; meta: string; code: string };

function fences(text: string): Fence[] {
  return [...text.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
    .map((match) => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

function compile(code: string): { javascript: string; diagnostics: readonly ts.Diagnostic[] } {
  const file = resolve(lessonDir, "__in_memory_example.ts");
  const options: ts.CompilerOptions = {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    moduleDetection: ts.ModuleDetectionKind.Legacy,
    types: [],
    skipLibCheck: true,
    noEmitOnError: true,
  };
  const host = ts.createCompilerHost(options);
  const originalGetSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, onError, shouldCreateNewSourceFile) => {
    if (resolve(name) === file) {
      return ts.createSourceFile(file, code, languageVersion, true);
    }
    return originalGetSourceFile(name, languageVersion, onError, shouldCreateNewSourceFile);
  };
  let javascript = "";
  host.writeFile = (name, text) => {
    if (name.endsWith(".js")) javascript = text;
  };
  const program = ts.createProgram([file], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (!diagnostics.length) program.emit();
  return { javascript, diagnostics };
}

function diagnosticText(diagnostics: readonly ts.Diagnostic[]): string {
  return diagnostics.map((item) => {
    const location = item.file && item.start !== undefined
      ? `line ${item.file.getLineAndCharacterOfPosition(item.start).line + 1}: `
      : "";
    return `${location}TS${item.code}: ${ts.flattenDiagnosticMessageText(item.messageText, "\n")}`;
  }).join("\n");
}

function checked(code: string, label: string): string {
  const result = compile(code);
  if (result.diagnostics.length) throw new Error(`${label}\n${diagnosticText(result.diagnostics)}`);
  return result.javascript;
}

function execute(javascript: string, label: string): string {
  const lines: string[] = [];
  runInNewContext(javascript, {
    console: { log: (...values: unknown[]) => lines.push(format(...values)) },
  }, { timeout: 2000, filename: label });
  return lines.join("\n");
}

function equal(actual: string, expected: string, label: string): void {
  if (normalize(actual) !== normalize(expected)) {
    throw new Error(`${label}\nExpected:\n${expected}\nActual:\n${actual}`);
  }
}

function testNames(tests: string): string[] {
  const names = [...tests.matchAll(/^function (test_\w+)\(/gm)].map((match) => match[1]);
  if (!names.length) throw new Error("No test_* functions were found");
  return names;
}

function exerciseFailures(code: string, exercise: Exercise): string[] {
  const tests = exercise.tests ?? "";
  // Compilation errors are not evidence that a starter fails its behavior tests.
  const javascript = checked(`${code}\n${tests}`, exercise.id);
  const failures: string[] = [];
  for (const name of testNames(tests)) {
    try {
      // Each test gets fresh declarations, so one failure cannot skip later tests.
      execute(`${javascript}\n${name}();`, `${exercise.id}: ${name}`);
    } catch (error) {
      failures.push(`${name}: ${String(error)}`);
    }
  }
  return failures;
}

function runExercise(code: string, exercise: Exercise): void {
  const failures = exerciseFailures(code, exercise);
  if (failures.length) throw new Error(`${exercise.id}\n${failures.join("\n")}`);
}

const exercises: Exercise[] = YAML.parse(read("exercises.yaml")).exercises;
const args = process.argv.slice(2);

if (args.length) {
  if (args.length !== 3 || args[0] !== "--exercise") {
    throw new Error("Usage: node verify.ts [--exercise ID path/to/answer.ts]");
  }
  const exercise = exercises.find((item) => item.id === args[1] && item.tests && item.lang === "ts");
  if (!exercise) throw new Error(`Unknown TypeScript coding exercise: ${args[1]}`);
  runExercise(readFileSync(resolve(args[2]), "utf8"), exercise);
  console.log(`PASS ${exercise.id}`);
} else {
  const blocks = fences(read("index.mdx"));
  let examples = 0;
  for (const [index, block] of blocks.entries()) {
    if (block.lang !== "ts" || !/\brun\b/.test(block.meta)) continue;
    const title = /title="([^"]+)"/.exec(block.meta)?.[1] ?? `example ${index}`;
    const javascript = checked(block.code, title);
    const output = execute(javascript, title);
    // Match the transformations used by src/workers/ts.worker.ts as well as tsc.
    const browserCode = transform(block.code, {
      transforms: ["typescript", "imports"], production: true,
    }).code;
    equal(execute(browserCode, title), output, `${title}: site's transpiler`);
    if (blocks[index + 1]?.lang === "output") {
      equal(output, blocks[index + 1].code, title);
    } else {
      throw new Error(`Missing output for ${title}`);
    }
    if (block.code.includes("@ts-expect-error")) {
      const withoutSuppression = block.code.replace(/^.*@ts-expect-error.*\n/gm, "");
      const errors = compile(withoutSuppression).diagnostics;
      if (errors.length !== 1 || errors[0].code !== 2345) {
        throw new Error(`${title}: expected the argument-type diagnostic TS2345`);
      }
    }
    examples++;
  }

  // Positive assignments and intentionally rejected assignments substantiate prose claims.
  equal(execute(checked(read("type-contracts.ts"), "type-contracts.ts"), "type-contracts.ts"),
    "", "Type contracts produce no runtime output");

  const emitted = checked(read("enum-runtime.ts"), "enum-runtime.ts");
  const sourceFence = blocks.find((block) => block.meta.includes('title="enum-runtime.ts"'));
  if (!sourceFence) throw new Error("Missing enum source fence");
  equal(read("enum-runtime.ts"), sourceFence.code, "Companion source matches lesson");
  const emittedFence = blocks.find((block) => block.lang === "js" && block.meta.includes("Emitted JavaScript"));
  if (!emittedFence) throw new Error("Missing emitted JavaScript fence");
  equal(emitted, emittedFence.code, "Emitted enum JavaScript");
  equal(execute(emittedFence.code, "emitted enum"), "csv json", "Emitted enum execution");

  const numericFence = blocks.find((block) => block.lang === "js" && block.meta.includes("Emitted JavaScript for DeliveryCode"));
  const numericSource = blocks.find((block) => block.meta.includes('title="enum-values.ts"'));
  if (!numericFence || !numericSource) throw new Error("Missing numeric enum emit fence or source");
  const numericEnum = numericSource.code.split("enum DeliveryName")[0] +
    'console.log(Object.keys(DeliveryCode).join(","));\n';
  equal(checked(numericEnum, "numeric enum"), numericFence.code, "Emitted numeric enum JavaScript");
  equal(execute(numericFence.code, "numeric enum"), "0,8,9,Standard,Express,Overnight", "Numeric enum keys");
  const tscFence = blocks.find((block) => block.lang === "text" && block.meta.includes("tsc output"));
  if (!tscFence?.code.includes("error TS2345: Argument of type 'string' is not assignable to parameter of type 'Format'.")) {
    throw new Error("Missing or wrong tsc diagnostic text");
  }

  let testedExercises = 0;
  for (const exercise of exercises) {
    for (const block of fences(exercise.prompt)) {
      if (block.lang === "ts") {
        const output = execute(checked(block.code, exercise.id), exercise.id);
        if (exercise.id === "trace-an-intersection") equal(output, "5\ntrue", exercise.id);
      }
    }
    if (!exercise.tests || !exercise.solution || !exercise.starter) continue;
    runExercise(exercise.solution, exercise);
    const failures = exerciseFailures(exercise.starter, exercise);
    if (!failures.length) throw new Error(`${exercise.id}: starter unexpectedly passes`);
    console.log(`PASS ${exercise.id}: solution passes ${testNames(exercise.tests).length} tests; starter fails ${failures.length}`);
    testedExercises++;
  }

  const questions: Question[] = YAML.parse(read("quiz.yaml")).questions;
  let quizPrograms = 0;
  let quizChoices = 0;
  for (const question of questions) {
    if (["union-operation", "preserve-choice", "string-enum-contract"].includes(question.id)) {
      for (const option of question.options ?? []) {
        let code: string;
        let expectedError: number;
        if (question.id === "union-operation") {
          code = `function inspect(value: string | number) { return ${option.text}; }\ninspect("r");\ninspect(2);`;
          expectedError = 2339;
        } else if (question.id === "preserve-choice") {
          code = `${option.text}\nfunction accept(format: "csv" | "json") { return format; }\naccept(options.format);`;
          expectedError = 2345;
        } else {
          code = `${question.code}\n${option.text};`;
          expectedError = 2345;
        }
        const result = compile(code);
        if (option.correct) {
          if (result.diagnostics.length) throw new Error(`${question.id}\n${diagnosticText(result.diagnostics)}`);
          execute(result.javascript, `${question.id}: ${option.text}`);
        } else if (result.diagnostics.length !== 1 || result.diagnostics[0].code !== expectedError) {
          throw new Error(`${question.id}: unexpected diagnostic for ${option.text}\n${diagnosticText(result.diagnostics)}`);
        }
        quizChoices++;
      }
    }
    if (!question.code || question.lang !== "ts") continue;
    const javascript = checked(question.code, question.id);
    if (question.type === "output") {
      const correct = question.options?.find((option) => option.correct);
      if (!correct) throw new Error(`${question.id}: missing answer`);
      equal(execute(javascript, question.id), correct.text, question.id);
    }
    quizPrograms++;
  }
  console.log(`PASS ${examples} TypeScript examples and outputs with tsc and the site's transpiler`);
  console.log("PASS type contracts, including expected compiler errors");
  console.log("PASS emitted enum JavaScript and the object-reference trace");
  console.log(`PASS ${testedExercises} exercise solutions; all ${testedExercises} starters fail runtime tests`);
  console.log(`PASS ${quizPrograms} quiz programs and ${quizChoices} compiler-checked choices`);
  console.log(`Checked with TypeScript ${ts.version}, Node.js ${process.versions.node}`);
}
