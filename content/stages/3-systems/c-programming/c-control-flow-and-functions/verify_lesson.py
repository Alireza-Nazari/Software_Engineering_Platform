"""Verify this lesson's C programs with Python 3.13, Node, and the local cc.

Run from any directory within the installed repository. YAML is read through the
repository's existing Node dependency. Compiler artifacts stay in this lesson's
temporary subdirectories and are removed after each run.
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile


LESSON = Path(__file__).resolve().parent
FENCE = re.compile(r"^```([^\n]*)\n(.*?)^```[ \t]*$", re.MULTILINE | re.DOTALL)
FLAGS = ["-std=c17", "-Wall", "-Wextra", "-Wpedantic", "-Werror"]


def run_c(source: str) -> str:
    """Compile a complete C program; return stdout or fail on any diagnostic."""
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        folder = Path(directory)
        program = folder / "program.c"
        executable = folder / "program"
        program.write_text(source, encoding="utf-8")
        environment = dict(os.environ, TMPDIR=directory)
        build = subprocess.run(
            ["cc", *FLAGS, str(program), "-o", str(executable)],
            cwd=directory, env=environment, text=True, capture_output=True, timeout=30,
        )
        if build.returncode or build.stderr:
            raise RuntimeError(f"C compilation failed or produced diagnostics:\n{build.stderr}")
        result = subprocess.run(
            [str(executable)], cwd=directory, env=environment,
            text=True, capture_output=True, timeout=5,
        )
        if result.returncode or result.stderr:
            raise RuntimeError(f"C execution failed ({result.returncode}):\n{result.stderr}")
        return result.stdout


def read_data() -> tuple[list[dict], list[dict]]:
    repository = next(parent for parent in LESSON.parents if (parent / "package.json").is_file())
    script = """
        import { readFileSync } from 'node:fs';
        import { parse } from 'yaml';
        const paths = JSON.parse(readFileSync(0, 'utf8'));
        process.stdout.write(JSON.stringify(paths.map(p => parse(readFileSync(p, 'utf8')))));
    """
    parsed = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        input=json.dumps([str(LESSON / "quiz.yaml"), str(LESSON / "exercises.yaml")]),
        cwd=repository, capture_output=True, text=True, timeout=30, check=True,
    )
    quiz, exercises = json.loads(parsed.stdout)
    return quiz["questions"], exercises["exercises"]


def run_exercise(exercise: dict, implementation: str) -> int:
    namespace: dict = {"__name__": "exercise"}
    exec(compile(implementation, f"{exercise['id']}-answer", "exec"), namespace)
    exec(compile(exercise["tests"], f"{exercise['id']}-tests", "exec"), namespace)
    tests = [value for name, value in namespace.items() if name.startswith("test_") and callable(value)]
    if not tests:
        raise RuntimeError(f"No tests discovered for {exercise['id']}")
    for test in tests:
        test()
    return len(tests)


def check_equal(actual: str, expected: str, label: str) -> None:
    if actual.rstrip() != expected.rstrip():
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")


def verify() -> None:
    quiz, exercises = read_data()
    body = (LESSON / "index.mdx").read_text(encoding="utf-8")
    fences = list(FENCE.finditer(body))
    examples = 0
    for index, fence in enumerate(fences):
        if fence[1].split()[0] != "c":
            continue
        following = fences[index + 1]
        if following[1].strip() != "output":
            raise AssertionError("Every lesson C program needs an adjacent output fence")
        check_equal(run_c(fence[2]), following[2], fence[1])
        examples += 1
        if 'title="boundary_bug.c"' in fence[1]:
            fixed = fence[2].replace("i <= limit", "i < limit")
            check_equal(
                run_c(fixed),
                "before: i=0 total=0\nbefore: i=1 total=0\nbefore: i=2 total=1\ntotal=3\n",
                "repaired boundary example",
            )
            for limit, expected in [(0, "total=0\n"), (1, "before: i=0 total=0\ntotal=0\n")]:
                check_equal(run_c(fixed.replace("int limit = 3;", f"int limit = {limit};")), expected, f"limit {limit}")

    outputs = 0
    for question in quiz:
        if question["type"] == "output":
            expected = next(option["text"] for option in question["options"] if option.get("correct"))
            check_equal(run_c(question["code"]), expected, question["id"])
            outputs += 1

    coding = reading = 0
    for exercise in exercises:
        if exercise.get("tests"):
            run_exercise(exercise, exercise["solution"])
            try:
                run_exercise(exercise, exercise["starter"])
            except AssertionError:
                pass
            else:
                raise AssertionError(f"Starter unexpectedly passed: {exercise['id']}")
            coding += 1
        if exercise["kind"] == "code-reading":
            source = next(fence[2] for fence in FENCE.finditer(exercise["prompt"]) if fence[1].strip() == "c")
            expected = next(fence[2] for fence in FENCE.finditer(exercise["answer"]) if fence[1].strip() == "text")
            check_equal(run_c(source), expected, exercise["id"])
            reading += 1

    print(f"PASS: {examples} lesson programs; repaired boundary example at limits 0, 1, 3.")
    print(f"PASS: {outputs} quiz outputs; {reading} code-reading exercise.")
    print(f"PASS: {coding} C exercise solutions; {coding} starters fail behavioral assertions.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exercise", help="Exercise ID for checking a learner's answer")
    parser.add_argument("--answer", type=Path, help="Python file defining the C source string")
    arguments = parser.parse_args()
    if bool(arguments.exercise) != bool(arguments.answer):
        parser.error("--exercise and --answer must be supplied together")
    if arguments.exercise:
        _, exercises = read_data()
        exercise = next((item for item in exercises if item["id"] == arguments.exercise), None)
        if not exercise or not exercise.get("tests"):
            parser.error("Choose an exercise with C compilation tests: repair-sum or clamp-value")
        count = run_exercise(exercise, arguments.answer.read_text(encoding="utf-8"))
        print(f"PASS: {arguments.exercise}, {count} test(s).")
    else:
        verify()


if __name__ == "__main__":
    main()
