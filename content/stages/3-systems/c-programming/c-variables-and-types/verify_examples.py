"""Verify this lesson's C outputs and Python exercises using local cc and Node.

Run from any directory with Python 3.13. The repository's existing yaml package
is used through Node; no dependency installation is needed. All temporary files
stay in the lesson folder and are removed. sizes.c checks the documented macOS
arm64 snapshot; a different data model may legitimately produce different sizes.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import tempfile


LESSON = Path(__file__).resolve().parent
REPO = LESSON.parents[4]
FENCE = re.compile(r"^```(\w+)([^\n]*)\n(.*?)^```[ \t]*$", re.M | re.S)


def load_yaml(name: str) -> dict:
    loader = """
import fs from 'node:fs';
import YAML from 'yaml';
console.log(JSON.stringify(YAML.parse(fs.readFileSync(process.argv[1], 'utf8'))));
"""
    result = subprocess.run(
        ["node", "--input-type=module", "-e", loader, str(LESSON / name)],
        cwd=REPO, check=True, capture_output=True, text=True,
    )
    return json.loads(result.stdout)


def compile_run(source: str, name: str, work: Path, *, signed_warning: bool = False) -> str:
    source_path = work / f"{name}.c"
    binary = work / name
    source_path.write_text(source)
    environment = {**os.environ, "TMPDIR": str(work)}
    compiled = subprocess.run(
        ["cc", "-std=c17", "-Wall", "-Wextra", "-Wpedantic",
         "-Wconversion", "-Wsign-conversion", str(source_path), "-o", str(binary)],
        check=True, capture_output=True, text=True, env=environment,
    )
    if signed_warning:
        assert "-Wsign-compare" in compiled.stderr, compiled.stderr
    else:
        assert not compiled.stderr, compiled.stderr
    result = subprocess.run([str(binary)], check=True, capture_output=True, text=True)
    assert not result.stderr, result.stderr
    return result.stdout.rstrip()


def python_tests(source: str, tests: str) -> tuple[int, list[str]]:
    namespace: dict = {}
    exec(compile(source + "\n" + tests, "<lesson exercise>", "exec"), namespace)
    failures = []
    functions = [(name, fn) for name, fn in namespace.items() if name.startswith("test_")]
    assert functions, "No tests discovered"
    for name, function in functions:
        try:
            function()
        except (AssertionError, NotImplementedError) as error:
            failures.append(f"{name}: {type(error).__name__}")
    return len(functions), failures


def c_block(text: str) -> str:
    return next(match[3] for match in FENCE.finditer(text) if match[1] == "c")


def main() -> None:
    exercises = load_yaml("exercises.yaml")["exercises"]
    quiz = load_yaml("quiz.yaml")["questions"]
    body = (LESSON / "index.mdx").read_text()
    blocks = list(FENCE.finditer(body))
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as scratch:
        work = Path(scratch)
        count = 0
        for index, block in enumerate(blocks):
            if block[1] != "c":
                continue
            title = re.search(r'title="([^"]+)"', block[2])
            assert title is not None
            name = Path(title[1]).stem
            expected = blocks[index + 1]
            assert expected[1] == "output", f"Missing output for {name}"
            actual = compile_run(block[3], name, work, signed_warning=name == "mixed")
            assert actual == expected[3].rstrip(), f"{name}: {actual!r}"
            print(f"C example {name}: output matched")
            count += 1

        for block in blocks:
            if block[1] == "sh":
                result = subprocess.run(
                    ["zsh", "-f", "-c", block[3]], cwd=work, check=True,
                    capture_output=True, text=True,
                    env={**os.environ, "TMPDIR": str(work)},
                )
                assert not result.stderr, result.stderr
                print("Documented shell command: passed")

        quiz_count = 0
        for question in quiz:
            if question["type"] != "output":
                continue
            expected = next(option["text"] for option in question["options"] if option.get("correct"))
            actual = compile_run(question["code"], question["id"], work)
            assert actual == expected, f"Quiz {question['id']}: {actual!r}"
            quiz_count += 1

        for exercise in exercises:
            if "tests" not in exercise:
                continue
            total, failures = python_tests(exercise["solution"], exercise["tests"])
            assert not failures, failures
            _, starter_failures = python_tests(exercise["starter"], exercise["tests"])
            assert starter_failures, f"Starter passed: {exercise['id']}"
            print(f"{exercise['id']}: {total} solution tests passed; starter failed {len(starter_failures)}")

        trace = next(exercise for exercise in exercises if exercise["id"] == "trace-three-types")
        expected = next(match[3].rstrip() for match in FENCE.finditer(trace["answer"]) if match[1] == "text")
        assert compile_run(c_block(trace["prompt"]), "trace", work) == expected

        repair = next(exercise for exercise in exercises if exercise["id"] == "terminal-repair")
        starter = c_block(repair["prompt"])
        solution = c_block(repair["answer"])
        expected = "average=2.5 bytes=4500000000"
        actual_starter = compile_run(starter, "repair_starter", work)
        assert actual_starter == "average=2.0 bytes=205032704"
        assert actual_starter != expected
        assert compile_run(solution, "repair", work) == expected
        zero_case = solution.replace("total = 5", "total = 6").replace("records = 50000u", "records = 0u")
        assert compile_run(zero_case, "repair_zero", work) == "average=3.0 bytes=0"
        for label, partial in [
            ("division_only", solution.replace("(unsigned long long)records", "records")),
            ("product_only", solution.replace("(double)total", "total")),
        ]:
            assert compile_run(partial, label, work) != expected
        command = next(match[3] for match in FENCE.finditer(repair["prompt"]) if match[1] == "sh")
        checked = subprocess.run(
            ["zsh", "-f", "-c", command], cwd=work, check=True,
            capture_output=True, text=True, env={**os.environ, "TMPDIR": str(work)},
        )
        assert checked.stdout.rstrip() == expected and not checked.stderr
        print("C terminal exercise: solution and zero case passed; starter and both partial repairs failed")
        print(f"Verified {count} lesson programs, {quiz_count} quiz outputs, C exercises, and both Python test suites.")


if __name__ == "__main__":
    main()
