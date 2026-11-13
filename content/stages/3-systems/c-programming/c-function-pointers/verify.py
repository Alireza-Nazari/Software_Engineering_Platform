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
from pathlib import Path
import platform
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
        extra = ["-g", "-fsanitize=undefined"] if sanitized else []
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


def compile_only(code: str, extra: list[str], tmp: Path) -> subprocess.CompletedProcess:
    source = tmp / "program.c"
    source.write_text(code + "\n", encoding="utf-8")
    return subprocess.run(
        ["cc", *FLAGS, *extra, str(source), "-o", str(tmp / "program")],
        capture_output=True, text=True, timeout=20,
    )


def check_compile_error(code: str, expected: str, label: str) -> None:
    """The lesson shows this program being rejected; compare the key diagnostic text."""
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        build = compile_only(code, [], Path(directory))
    if build.returncode == 0:
        raise AssertionError(f"{label}: expected a compile error")
    needle = expected.split(": error: ", 1)[1]
    if needle not in build.stderr:
        raise AssertionError(f"{label}: diagnostic changed\n{build.stderr}")


def check_silent_cast(code: str, body: str) -> None:
    """The cast compiles with no diagnostic under the lesson flags, runs (UB, so the
    printed value is not compared), and is reported by -Wcast-function-type."""
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        tmp = Path(directory)
        build = compile_only(code, [], tmp)
        if build.returncode or build.stderr:
            raise AssertionError(f"cast_demo.c: expected silent compile\n{build.stderr}")
        run = subprocess.run([str(tmp / "program")], capture_output=True, text=True, timeout=5)
        print(f"cast_demo.c observation (undefined behavior): stdout={run.stdout.strip()!r}, exit={run.returncode}")
        strict = compile_only(code, ["-Wcast-function-type"], tmp)
        if strict.returncode == 0 or "converts to incompatible function type" not in strict.stderr:
            raise AssertionError(f"cast_demo.c: -Wcast-function-type did not report\n{strict.stderr}")
        if "converts to incompatible function type" not in body:
            raise AssertionError("lesson lacks the quoted -Wcast-function-type diagnostic")


def check_assembly(examples: dict[str, tuple[str, str]], body: str) -> None:
    """Regenerate the assembly, run it, and check the excerpt on its named platform."""
    excerpt = re.search(
        r'^```text title="cc -std=c11 -O0 -S apply.c \(Apple Clang 16.0.0, arm64\)"\n(.*?)\n```',
        body, re.MULTILINE | re.DOTALL,
    )
    if excerpt is None:
        raise AssertionError("Missing the labeled apply.c assembly excerpt")
    version = subprocess.run(
        ["cc", "--version"], capture_output=True, text=True, check=True, timeout=20,
    ).stdout
    matches_platform = "Apple clang version 16.0.0" in version and platform.machine() == "arm64"
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        tmp = Path(directory)
        code, expected = examples["apply.c"]
        (tmp / "apply.c").write_text(code + "\n", encoding="utf-8")
        subprocess.run(["cc", "-std=c11", "-O0", "-S", "apply.c"], cwd=tmp, check=True, timeout=20)
        subprocess.run(["cc", "apply.s", "-o", "apply"], cwd=tmp, check=True, timeout=20)
        run = subprocess.run([str(tmp / "apply")], capture_output=True, text=True, check=True, timeout=5)
        if run.stderr or normalized(run.stdout) != normalized(expected):
            raise AssertionError(f"apply.s: unexpected execution result\n{run.stdout}\n{run.stderr}")
        if not matches_platform:
            print("Assembly ran; exact excerpt check requires Apple Clang 16.0.0 on arm64")
            return
        assembly = (tmp / "apply.s").read_text(encoding="utf-8")
        # Compare contiguous excerpts in order, ignoring presentation whitespace.
        compact = lambda text: "\n".join(" ".join(line.split()) for line in text.splitlines())
        remaining = compact(assembly)
        for part in excerpt.group(1).split("\n…\n"):
            needle = compact(part)
            if needle not in remaining:
                raise AssertionError(f"Assembly excerpt differs from real cc output:\n{part}")
            remaining = remaining.split(needle, 1)[1]
        if "blr x8" not in compact(assembly) or "bl _add_one" not in compact(assembly):
            raise AssertionError("apply.c must demonstrate indirect and direct calls")

        (tmp / "cast_demo.c").write_text(examples["cast_demo.c"][0] + "\n", encoding="utf-8")
        subprocess.run(["cc", "-std=c11", "-O0", "-S", "cast_demo.c"], cwd=tmp, check=True, timeout=20)
        cast_assembly = (tmp / "cast_demo.s").read_text(encoding="utf-8")
        half = cast_assembly.split("_half:", 1)[1].split(".cfi_endproc", 1)[0]
        if re.search(r"\b[wx]0\b", half) or not re.search(r"mov\s+w0, #8\b", cast_assembly):
            raise AssertionError("cast_demo.c no longer supports the stated w0 observation")
    print("Assembly: compiled and ran; excerpt and arm64 cast explanation checked against cc output")


def check_overflow_report(code: str, body: str) -> None:
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        tmp = Path(directory)
        build = compile_only(code, ["-g", "-fsanitize=undefined"], tmp)
        if build.returncode:
            raise AssertionError(f"debug_compare.c sanitized build failed\n{build.stderr}")
        run = subprocess.run([str(tmp / "program")], capture_output=True, text=True, timeout=5)
        expected = "debug_compare.c:13:15: runtime error: signed integer overflow: -2147483648 - 1 cannot be represented in type 'int'"
        if expected.split(": ", 1)[1] not in run.stderr or expected not in body:
            raise AssertionError(f"debug_compare.c: UBSan report changed\n{run.stderr}")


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
    # The laboratory owns the output for apply.c; Stepper copies must match it exactly.
    examples = {}
    for match in C_FENCE.finditer(body):
        title = re.search(r'title="([^"]+)"', match.group(1))
        expected = re.match(r'\s*```output\n(.*?)\n```', body[match.end():], re.DOTALL)
        if title and expected:
            if title.group(1) in examples:
                raise AssertionError(f"Duplicate standalone example: {title.group(1)}")
            examples[title.group(1)] = (match.group(2), expected.group(1))
    example_count = 0
    step_count = 0
    for match in C_FENCE.finditer(body):
        following = body[match.end():]
        expected = re.match(r'\s*```output\n(.*?)\n```', following, re.DOTALL)
        if expected is None:
            if ('title="apply.c"' not in match.group(1)
                    or not re.search(r'\{\d+\}', match.group(1))
                    or match.group(2) != examples["apply.c"][0]):
                raise AssertionError(f"C example lacks output or differs from apply.c: {match.group(1)}")
            check_program(match.group(2), examples["apply.c"][1], f"Stepper {step_count + 1}")
            step_count += 1
            continue
        title = match.group(1)
        if 'title="nocast.c"' in title:
            check_compile_error(match.group(2), expected.group(1), title)
        elif 'title="cast_demo.c"' in title:
            check_silent_cast(match.group(2), body)
        else:
            check_program(match.group(2), expected.group(1), title)
        if 'title="debug_compare.c"' in title:
            check_overflow_report(match.group(2), body)
        if any(f'title="{name}"' in title for name in ("context.c", "handler.c", "optional.c", "wrapper.c")):
            check_program(match.group(2), expected.group(1), f"{title} sanitizers", sanitized=True)
        example_count += 1
    if step_count != 5:
        raise AssertionError(f"Expected five full Stepper listings, found {step_count}")
    print(f"C examples: {example_count} passed; {step_count} Stepper listings compiled and ran")
    print("Sanitizers: context, handler, optional callback, wrapper passed; comparator overflow detected")
    check_assembly(examples, body)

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
    driver_count = 0
    for exercise in coding:
        for driver in C_FENCE.finditer(exercise["prompt"]):
            if '#include "answer.c"' not in driver.group(2):
                raise AssertionError(f"{exercise['id']}: standalone driver lacks answer.c")
            code = driver.group(2).replace('#include "answer.c"', source_from_wrapper(exercise["solution"]))
            check_program(code, "PASS", f"{exercise['id']} standalone driver")
            driver_count += 1
    print(f"Standalone exercise drivers: {driver_count} compiled and passed")
    for exercise in coding:
        failures = check_exercise(exercise, exercise["starter"])
        if not failures:
            raise AssertionError(f"{exercise['id']}: starter unexpectedly passed")
    print(f"Exercise starters: {len(coding)} compiled and failed their contract tests as expected")


if __name__ == "__main__":
    main()
