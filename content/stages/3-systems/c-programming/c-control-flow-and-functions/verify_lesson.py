"""Verify this lesson with Python 3.13, Node, and Apple Clang 16.0.0 on arm64.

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
import textwrap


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


def titled_source(fences: list[re.Match], title: str) -> str:
    return next(fence[2] for fence in fences if f'title="{title}"' in fence[1])


def run_body(source: str) -> str:
    return run_c("#include <stdio.h>\nint main(void)\n{\n" + source + "\nreturn 0;\n}\n")


def verify_traces(body: str, fences: list[re.Match]) -> None:
    """Tie highlighted copies to runnable listings and table rows to execution."""
    value = titled_source(fences, "value.c")
    loops = titled_source(fences, "loops.c")
    loop = textwrap.dedent(re.search(r"    int total = 0;\n    for .*?\n    }\n", loops, re.S)[0])
    groups = re.findall(r'<Stepper title="([^"]*)">(.*?)</Stepper>', body, re.S)
    assert len(groups) == 2
    for title, contents in groups:
        steps = re.findall(r'<Step title="[^"]*">(.*?)</Step>', contents, re.S)
        is_call = title == "Separate objects at each call step"
        source = value if is_call else loop
        if is_call:
            lines = source.splitlines()
            line = lambda text: lines.index(text) + 1
            highlights = [
                {line("    int boxes = 3;")},
                {line("int add_one(int count)"), line("    int proposed = add_one(boxes);")},
                {line("    count = count + 1;")},
                {line("    return count;"), line("    int proposed = add_one(boxes);")},
                {line("    boxes = proposed;")},
            ]
        else:
            highlights = [{1, 2}, {2, 3}, {2}, {3}, {2}, {3}, {2}, {2}]
        assert len(steps) == len(highlights), title
        for step, expected_lines in zip(steps, highlights, strict=True):
            snippets = list(FENCE.finditer(step))
            assert len(snippets) == 1
            snippet = snippets[0]
            assert snippet[2] == source, f"Stepper code differs from its listing: {title}"
            actual_lines = {int(n) for n in re.search(r"\{([\d,]+)\}", snippet[1])[1].split(",")}
            assert actual_lines == expected_lines, f"Incorrect highlighted lines: {title}"
            assert step.strip().splitlines()[-1].startswith("Predict before pressing Next:")
        if not is_call:
            rows = re.findall(r"^\| (Initialize|Test|Body|Update) \| (\d+) \| (\d+) \| ([^|]+) \|$", contents, re.M)
            expected = "".join(f"{action}|{i}|{total}|{test.strip()}\n" for action, i, total, test in rows)
            # Observe the original loop's initialization, condition, body and update.
            traced = loop.replace(
                "int i = 0; i < 3; i++",
                'int i = (printf("Initialize|0|%d|not tested\\n", total), 0); '
                '(printf("Test|%d|%d|%d < 3: %s\\n", i, total, i, i < 3 ? "true" : "false"), i < 3); '
                'i++, printf("Update|%d|%d|not tested\\n", i, total)',
            ).replace("total += i;", 'total += i;\n    printf("Body|%d|%d|not tested\\n", i, total);')
            check_equal(run_body(traced), expected, "loop trace table")
            check_equal(run_body(loop + 'printf("%d\\n", total);'), "3\n", "loop snippet")

    labels = ["Components.", "How information moves.", "What each step means.", "Why it is drawn this way.", "Simplification."]
    figures = re.findall(r"<Figure\b.*?</Figure>", body, re.S)
    assert len(figures) == 8
    for figure in figures:
        assert '<Fragment slot="guide">' in figure
        assert all(f"**{label}**" in figure for label in labels)
        if "<MemoryDiagram" in figure:
            assert "may create no stack slot for `count` at all" in figure
    assert sum("```mermaid" in figure for figure in figures) == 3


def verify_snippets(fences: list[re.Match]) -> None:
    snippets = [fence for fence in fences if "snippet" in fence[1].split()]
    assert len(snippets) == 4
    branches, division, loop, switch = [fence[2] for fence in snippets]
    for score, expected in [(-1, "invalid"), (59, "retry"), (60, "pass"), (101, "invalid")]:
        check_equal(run_body(f"int score = {score};\n" + branches), expected, f"score {score}")
    for divisor, expected in [(0, ""), (2, "more than two"), (4, "")]:
        check_equal(run_body(f"int total = 8, divisor = {divisor};\n" + division), expected, f"divisor {divisor}")
    for limit, expected in [(0, "0"), (1, "0"), (3, "3")]:
        check_equal(run_body(f"int total = 0, limit = {limit};\n" + loop + 'printf("%d\\n", total);'), expected, f"snippet limit {limit}")
    for level, expected in [(1, "one"), (2, "two"), (3, "other")]:
        check_equal(run_body(f"int level = {level};\n" + switch), expected, f"switch level {level}")


def verify_tools(fences: list[re.Match]) -> None:
    """Reproduce the compiler-specific evidence with Apple Clang 16 on arm64."""
    with tempfile.TemporaryDirectory(prefix=".verify-", dir=LESSON) as directory:
        folder = Path(directory)
        environment = dict(os.environ, TMPDIR=directory, LC_ALL="C")

        def command(*args: str) -> subprocess.CompletedProcess:
            return subprocess.run(args, cwd=folder, env=environment, text=True, capture_output=True, timeout=30)

        def build(source: str, filename: str, flags: list[str]) -> subprocess.CompletedProcess:
            (folder / filename).write_text(source, encoding="utf-8")
            return command("cc", *flags, filename, "-o", "demo")

        version = command("cc", "--version")
        assert "Apple clang version 16.0.0 (clang-1600.0.26.4)" in version.stdout, version.stdout
        assert "Target: arm64-apple-" in version.stdout, version.stdout
        warnings = build(titled_source(fences, "warnings.c"), "warnings.c", FLAGS[:-1])
        assert warnings.returncode == 0, warnings.stderr
        assert re.findall(r"warning:.*?\[(-W[^]]+)\]", warnings.stderr) == [
            "-Wreturn-type", "-Wparentheses", "-Wempty-body",
        ], warnings.stderr
        expected = titled_source(fences, "cc -std=c17 -Wall -Wextra -Wpedantic warnings.c -o warnings; Apple Clang 16.0.0")
        assert warnings.stderr == expected, "Displayed compiler diagnostics differ from real output"
        # The broken program has undefined behavior; its executable has no expected output.
        fixed = titled_source(fences, "warnings_fixed.c")
        sign = re.search(r"^int sign\(int n\).*?^}", fixed, re.M | re.S)[0]
        check_equal(run_c('#include <stdio.h>\n' + sign + '\nint main(void) { printf("%d %d %d\\n", sign(-5), sign(0), sign(5)); return 0; }\n'), "-1 0 1", "repaired sign paths")

        switch = titled_source(fences, "switch.c")
        result = build(switch, "prog.c", FLAGS[:-1] + ["-Wimplicit-fallthrough"])
        assert result.returncode == 0, result.stderr
        assert re.findall(r"^prog.c:(\d+):\d+: warning:.*?\[(-W[^]]+)\]", result.stderr, re.M) == [
            ("9", "-Wimplicit-fallthrough"), ("11", "-Wimplicit-fallthrough"),
        ], result.stderr
        output = command(str(folder / "demo"))
        assert output.returncode == 0 and not output.stderr
        check_equal(output.stdout, "two\nthree\ntwo", "explicit fallthrough flag")
        for standard, marker in [("c17", "__attribute__((fallthrough));"), ("c2x", "[[fallthrough]];")]:
            annotated = switch.replace('puts("one");\n        case', f'puts("one");\n            {marker}\n        case', 1)
            annotated = annotated.replace('puts("two");\n        case', f'puts("two");\n            {marker}\n        case', 1)
            result = build(annotated, "prog.c", [f"-std={standard}", *FLAGS[1:], "-Wimplicit-fallthrough"])
            assert result.returncode == 0 and not result.stderr, result.stderr
            output = command(str(folder / "demo"))
            assert output.returncode == 0 and not output.stderr
            check_equal(output.stdout, "two\nthree\ntwo", f"intentional fallthrough in {standard}")

        overflow = "int main(void) { volatile int x = 2147483647; x++; return 0; }\n"
        result = build(overflow, "prog.c", ["-std=c17", "-g", "-fsanitize=undefined"])
        assert result.returncode == 0 and not result.stderr, result.stderr
        result = command(str(folder / "demo"))
        assert "runtime error: signed integer overflow" in result.stderr, result.stderr

        addone = re.search(r"^int add_one.*?^}", titled_source(fences, "value.c"), re.M | re.S)[0] + "\n"
        (folder / "addone.c").write_text(addone, encoding="utf-8")
        for optimization in ["-O2", "-O0"]:
            result = command("cc", "-std=c17", optimization, "-S", "addone.c")
            assert result.returncode == 0 and not result.stderr, result.stderr
            raw = (folder / "addone.s").read_text(encoding="utf-8")
            instructions = []
            for line in raw.splitlines():
                line = line.split(";", 1)[0].rstrip()
                if not line or line.lstrip().startswith("."):
                    continue
                instructions.append(line)
            expected = titled_source(fences, f"cc -std=c17 {optimization} -S, Apple Clang 16.0.0, arm64")
            check_equal("\n".join(instructions), expected, f"{optimization} assembly")
        check_equal(run_c(addone + "int main(void) { return add_one(3) != 4; }\n"), "", "isolated add_one")

        # Apple Clang 16 calls its draft C23 mode c2x. Check the changed () rule.
        prototype = "int ready();\nint main(void) { return ready(1); }\nint ready(int n) { return n; }\n"
        result = build(prototype, "prototype.c", ["-std=c17"])
        assert result.returncode == 0, result.stderr
        result = build(prototype, "prototype.c", ["-std=c2x"])
        assert result.returncode != 0 and "too many arguments" in result.stderr, result.stderr


def verify() -> None:
    quiz, exercises = read_data()
    body = (LESSON / "index.mdx").read_text(encoding="utf-8")
    fences = list(FENCE.finditer(body))
    verify_traces(body, fences)
    verify_snippets(fences)
    verify_tools(fences)
    examples = 0
    for index, fence in enumerate(fences):
        if fence[1].split()[0] != "c":
            continue
        if re.search(r"\{[\d,]+\}", fence[1]) or "snippet" in fence[1].split():
            continue  # Checked against source listings and run in context above.
        if 'title="warnings.c"' in fence[1]:
            continue  # Compiler diagnostics are checked separately, without -Werror.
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
    print("PASS: 5 call steps, 8 loop steps, live trace tables, 4 illustrative snippets, 8 reading guides.")
    print("PASS: exact warning transcript, repaired sign paths, fallthrough flags/markers, UBSan overflow, O0/O2 assembly, C17/C23 declarations.")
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
