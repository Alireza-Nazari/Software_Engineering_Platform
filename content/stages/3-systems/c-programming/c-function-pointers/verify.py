"""Verify this lesson's native C examples and exercises with Python, Node, and cc.

Run from any directory: python3 -B path/to/this/verify.py
Check an edited wrapper: python3 -B verify.py --exercise twice-apply --answer answer.py
Node uses the repository's installed YAML dependency; no Python packages are needed.
All generated source and executable files stay in temporary lesson subdirectories.
"""

from __future__ import annotations

import argparse
import ast
import contextlib
import os
from pathlib import Path
import re
import subprocess
import tempfile


LESSON = Path(__file__).resolve().parent
REPOSITORY = LESSON.parents[4]
FLAGS = ["-std=c11", "-Wall", "-Wextra", "-Wpedantic", "-Werror"]
C_FENCE = re.compile(r'^```c([^\n]*)\n(.*?)\n```', re.MULTILINE | re.DOTALL)
OUTPUT = re.compile(r'^```output\n(.*?)\n```', re.MULTILINE | re.DOTALL)


def read_data() -> dict:
    """Use the existing repository dependency without creating generated data files."""
    import json

    program = """
        import fs from 'node:fs';
        import YAML from 'yaml';
        const root = process.argv[1];
        const result = {};
        for (const name of ['quiz', 'exercises']) {
            result[name] = YAML.parse(fs.readFileSync(`${root}/${name}.yaml`, 'utf8'));
        }
        process.stdout.write(JSON.stringify(result));
    """
    result = subprocess.run(
        ["node", "--input-type=module", "-e", program, str(LESSON)],
        cwd=REPOSITORY, capture_output=True, text=True, check=True, timeout=20,
    )
    return json.loads(result.stdout)


def normalized(output: str) -> str:
    return "\n".join(line.rstrip() for line in output.rstrip().splitlines())


def check_program(code: str, expected: str, label: str, *, sanitized: bool = False) -> None:
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        source = Path(directory) / "program.c"
        binary = Path(directory) / "program"
        source.write_text(code + "\n", encoding="utf-8")
        extra = ["-g", "-fsanitize=address,undefined"] if sanitized else []
        build = subprocess.run(
            ["cc", *FLAGS, *extra, str(source), "-o", str(binary)],
            capture_output=True, text=True, timeout=20,
        )
        if build.returncode:
            raise AssertionError(f"{label}: compilation failed\n{build.stderr}")
        result = subprocess.run(
            [str(binary)], capture_output=True, text=True, timeout=5,
        )
        if result.returncode or result.stderr:
            raise AssertionError(f"{label}: execution failed\n{result.stderr}")
        if normalized(result.stdout) != normalized(expected):
            raise AssertionError(
                f"{label}: expected {expected!r}, received {result.stdout!r}"
            )


def source_from_wrapper(wrapper: str) -> str:
    """Only accept a C_SOURCE string assignment, without executing answer-side Python."""
    statements = ast.parse(wrapper).body
    if len(statements) != 1 or not isinstance(statements[0], ast.Assign):
        raise ValueError("Keep the wrapper as one C_SOURCE string assignment.")
    assignment = statements[0]
    if (len(assignment.targets) != 1
            or not isinstance(assignment.targets[0], ast.Name)
            or assignment.targets[0].id != "C_SOURCE"):
        raise ValueError("The wrapper must assign C_SOURCE.")
    source = ast.literal_eval(assignment.value)
    if not isinstance(source, str):
        raise ValueError("C_SOURCE must be a string containing your C code.")
    return source


def check_exercise(exercise: dict, wrapper: str) -> list[str]:
    source = source_from_wrapper(wrapper)
    # Reject invalid C independently, so a compilation error never counts as the
    # intended behavioral failure of a supplied starter.
    syntax = subprocess.run(
        ["cc", *FLAGS, "-x", "c", "-fsyntax-only", "-"],
        input=source, capture_output=True, text=True, timeout=20,
    )
    if syntax.returncode:
        raise AssertionError(f"{exercise['id']}: invalid C\n{syntax.stderr}")
    namespace = {"C_SOURCE": source}
    exec(compile(exercise["tests"], f"{exercise['id']}-tests", "exec"), namespace)
    tests = [value for key, value in namespace.items() if key.startswith("test_") and callable(value)]
    if not tests:
        raise AssertionError(f"{exercise['id']}: no tests found")
    failures = []
    with contextlib.chdir(LESSON):
        for test in tests:
            try:
                test()
            except AssertionError as error:
                # Compilation failures should be investigated, not accepted as
                # evidence that the starter's documented behavior is faulty.
                if "C contract check" not in str(error):
                    raise
                failures.append(f"{test.__name__}: {error}")
    return failures


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exercise", help="Exercise ID to check with --answer")
    parser.add_argument("--answer", type=Path, help="Python wrapper holding your edited C_SOURCE")
    args = parser.parse_args()
    if bool(args.exercise) != bool(args.answer):
        parser.error("Supply --exercise and --answer together.")
    data = read_data()
    exercises = data["exercises"]["exercises"]

    if args.answer:
        exercise = next((item for item in exercises if item["id"] == args.exercise), None)
        if exercise is None or "tests" not in exercise:
            parser.error("Choose a coding or debugging exercise ID from exercises.yaml.")
        failures = check_exercise(exercise, args.answer.read_text(encoding="utf-8"))
        if failures:
            raise AssertionError("\n".join(failures))
        print(f"{args.exercise}: all C contract tests passed")
        return

    body = (LESSON / "index.mdx").read_text(encoding="utf-8")
    example_count = 0
    for match in C_FENCE.finditer(body):
        following = body[match.end():]
        expected = re.match(r'\s*```output\n(.*?)\n```', following, re.DOTALL)
        if expected is None:
            raise AssertionError(f"C example lacks adjacent output: {match.group(1)}")
        check_program(match.group(2), expected.group(1), match.group(1))
        if 'title="context.c"' in match.group(1):
            check_program(match.group(2), expected.group(1), "context sanitizers", sanitized=True)
        example_count += 1
    print(f"C examples: {example_count} passed; context also passed sanitizers")

    quiz_count = 0
    for question in data["quiz"]["questions"]:
        if question["type"] == "output":
            expected = next(option["text"] for option in question["options"] if option.get("correct"))
            check_program(question["code"], expected, question["id"])
            quiz_count += 1
    print(f"Quiz output programs: {quiz_count} passed")

    reading_count = 0
    coding = []
    for exercise in exercises:
        if exercise["kind"] == "code-reading":
            code = C_FENCE.search(exercise["prompt"])
            expected = OUTPUT.search(exercise["answer"])
            if code is None or expected is None:
                raise AssertionError(f"{exercise['id']}: missing C or output fence")
            check_program(code.group(2), expected.group(1), exercise["id"])
            reading_count += 1
        if exercise["kind"] in {"coding", "debugging"}:
            coding.append(exercise)
            failures = check_exercise(exercise, exercise["solution"])
            if failures:
                raise AssertionError(f"{exercise['id']}: solution failed\n" + "\n".join(failures))
    print(f"Code-reading programs: {reading_count} passed")
    print(f"Exercise solutions: {len(coding)} passed")
    for exercise in coding:
        failures = check_exercise(exercise, exercise["starter"])
        if not failures:
            raise AssertionError(f"{exercise['id']}: starter unexpectedly passed")
    print(f"Exercise starters: {len(coding)} compiled and failed their contract tests as expected")


if __name__ == "__main__":
    main()
