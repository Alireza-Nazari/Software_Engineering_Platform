"""Check this lesson's native C examples and exercises without browser simulation.

Run from any directory: python3 path/to/c-structs/verify.py
For a learner answer saved as a Python SOURCE string:
  python3 verify.py --exercise fix-pointer --answer answer.py

Requires Python 3, cc, Node, and the repository's installed yaml package.
All temporary files are created inside this lesson folder and removed afterward.
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import tempfile


LESSON = Path(__file__).resolve().parent
ROOT = LESSON.parents[4]
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror"]


def read_data() -> dict:
    script = """
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
const dir = process.argv[1];
const read = (name) => parse(fs.readFileSync(path.join(dir, name), 'utf8'));
console.log(JSON.stringify({
  exercises: read('exercises.yaml').exercises,
  questions: read('quiz.yaml').questions
}));
"""
    result = subprocess.run(
        ["node", "--input-type=module", "-e", script, str(LESSON)],
        cwd=ROOT, capture_output=True, text=True, check=True, timeout=15,
    )
    return json.loads(result.stdout)


def run_c(source: str) -> str:
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as work:
        directory = Path(work)
        source_file = directory / "example.c"
        binary = directory / "example"
        source_file.write_text(source + "\n")
        env = {**os.environ, "TMPDIR": work}
        build = subprocess.run(
            ["cc", *FLAGS, str(source_file), "-o", str(binary)],
            capture_output=True, text=True, timeout=20, env=env,
        )
        assert build.returncode == 0, build.stderr
        assert not build.stderr, build.stderr
        result = subprocess.run(
            [str(binary)], capture_output=True, text=True, timeout=5, env=env,
        )
        assert result.returncode == 0, result.stderr
        assert not result.stderr, result.stderr
        return result.stdout.rstrip()


def fences(text: str) -> list[tuple[str, str, str]]:
    return re.findall(r"^```([^\s`]+)([^\n]*)\n(.*?)^```\s*$", text, re.M | re.S)


def check_exercise(exercise: dict, answer: str) -> list[str]:
    namespace = {"__name__": "lesson_answer"}
    exec(compile(answer, exercise["id"] + "-answer", "exec"), namespace)
    exec(compile(exercise["tests"], exercise["id"] + "-tests", "exec"), namespace)
    tests = [(name, value) for name, value in namespace.items()
             if name.startswith("test_") and callable(value)]
    assert tests, "No tests found"
    failures = []
    for name, test in tests:
        try:
            test()
        except Exception as error:
            failures.append(f"{name}: {type(error).__name__}: {error}")
    return failures


def verify_all(data: dict) -> None:
    blocks = fences((LESSON / "index.mdx").read_text())
    examples = 0
    for index, (lang, meta, source) in enumerate(blocks):
        if lang != "c":
            continue
        assert index + 1 < len(blocks) and blocks[index + 1][0] == "text" and 'title="Output"' in blocks[index + 1][1], meta
        actual = run_c(source)
        expected = blocks[index + 1][2].rstrip()
        if 'title="layout.c"' in meta:
            # The displayed layout is a measured macOS arm64 example, not universal.
            assert re.fullmatch(r"offsets: 0 \d+ \d+\nsize=\d+ alignment=\d+", actual), actual
            if platform.system() == "Darwin" and platform.machine() == "arm64":
                assert actual == expected, (meta, actual, expected)
            elif actual != expected:
                print(f"NOTE local layout differs from recorded arm64 macOS output: {actual!r}")
        else:
            assert actual == expected, (meta, actual, expected)
        examples += 1
        print(f"PASS C example {meta.strip()}: {actual!r}")

    output_questions = 0
    for question in data["questions"]:
        if question["type"] == "output":
            assert question["lang"] == "c"
            actual = run_c(question["code"])
            expected = next(option["text"] for option in question["options"] if option.get("correct"))
            assert actual == expected.rstrip(), (question["id"], actual, expected)
            output_questions += 1
            print(f"PASS output question {question['id']}: {actual!r}")

    coding = 0
    for exercise in data["exercises"]:
        if exercise["kind"] == "code-reading":
            sources = [code for lang, _, code in fences(exercise["prompt"]) if lang == "c"]
            outputs = [code for lang, meta, code in fences(exercise["answer"])
                       if lang == "text" and 'title="Output"' in meta]
            assert len(sources) == len(outputs) == 1
            assert run_c(sources[0]) == outputs[0].rstrip()
            print(f"PASS code-reading exercise {exercise['id']}")
        if exercise["kind"] not in ("coding", "debugging"):
            continue
        failures = check_exercise(exercise, exercise["solution"])
        assert not failures, (exercise["id"], failures)
        # Compile the starter as a library first: failure must be behavioral, not syntax.
        starter_namespace = {}
        exec(exercise["starter"], starter_namespace)
        run_c(starter_namespace["SOURCE"] + "\nint main(void) { return 0; }\n")
        failures = check_exercise(exercise, exercise["starter"])
        assert failures, f"Starter unexpectedly passes: {exercise['id']}"
        coding += 1
        print(f"PASS exercise {exercise['id']}: solution passes; starter fails {len(failures)} test(s)")
    print(f"Verified {examples} C examples, {output_questions} output questions, "
          f"1 reading exercise, and {coding} coding/debugging exercises.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exercise", help="Exercise ID to check")
    parser.add_argument("--answer", type=Path, help="Python file defining SOURCE")
    args = parser.parse_args()
    if bool(args.exercise) != bool(args.answer):
        parser.error("Use --exercise and --answer together")
    answer = args.answer.resolve().read_text() if args.answer else None
    os.chdir(LESSON)
    data = read_data()
    # Keep compiler temporary files, including those in exercise tests, in our folder.
    with tempfile.TemporaryDirectory(prefix=".compiler-", dir=LESSON) as work:
        old_tmp = os.environ.get("TMPDIR")
        os.environ["TMPDIR"] = work
        try:
            if args.exercise:
                exercise = next((e for e in data["exercises"] if e["id"] == args.exercise), None)
                if exercise is None or "tests" not in exercise:
                    parser.error("Choose an exercise with compiler tests: fix-pointer or resize-box")
                failures = check_exercise(exercise, answer or "")
                if failures:
                    raise SystemExit("FAIL " + args.exercise + "\n" + "\n".join(failures))
                print("PASS " + args.exercise)
            else:
                verify_all(data)
        finally:
            if old_tmp is None:
                os.environ.pop("TMPDIR", None)
            else:
                os.environ["TMPDIR"] = old_tmp


if __name__ == "__main__":
    main()
