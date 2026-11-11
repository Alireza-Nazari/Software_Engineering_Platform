"""Check local examples, quiz outputs, and exercise solutions or a learner attempt."""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parent
FENCE = re.compile(r"^```(\w+)([^\n]*)\n(.*?)^```[ \t]*$", re.MULTILINE | re.DOTALL)
TEST_RUNNER = """
import json
import sys

payload = json.load(sys.stdin)
namespace = {"__name__": "exercise"}
exec(compile(payload["code"], "attempt", "exec"), namespace)
exec(compile(payload["tests"], "tests", "exec"), namespace)
tests = sorted(name for name in namespace if name.startswith("test_") and callable(namespace[name]))
assert tests, "No test functions found"
failures = []
for name in tests:
    try:
        namespace[name]()
    except Exception as error:
        failures.append(f"{name}: {type(error).__name__}: {error}")
print(json.dumps({"tests": len(tests), "failures": failures}))
"""


def run_python(arguments: list[str], source: str | None = None) -> str:
    result = subprocess.run(
        [sys.executable, "-B", *arguments],
        input=source,
        text=True,
        capture_output=True,
        cwd=ROOT,
        timeout=30,
        check=False,
    )
    if result.returncode:
        raise AssertionError(result.stderr or result.stdout)
    return result.stdout.rstrip()


def check_equal(label: str, actual: str, expected: str) -> None:
    if actual != expected.rstrip():
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")
    print(f"PASS {label}")


def exercise_result(code: str, tests: str) -> dict[str, Any]:
    output = run_python(["-c", TEST_RUNNER], json.dumps({"code": code, "tests": tests}))
    result: dict[str, Any] = json.loads(output.splitlines()[-1])
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exercise", help="Exercise ID to test")
    parser.add_argument("--attempt", type=Path, help="Python file containing your implementation")
    args = parser.parse_args()
    exercises = yaml.safe_load((ROOT / "exercises.yaml").read_text())["exercises"]
    if bool(args.exercise) != bool(args.attempt):
        parser.error("Use --exercise and --attempt together")
    if args.exercise:
        matches = [e for e in exercises if e["id"] == args.exercise and "tests" in e]
        if not matches:
            parser.error("Choose an exercise ID with automatic tests")
        result = exercise_result(args.attempt.read_text(), matches[0]["tests"])
        if result["failures"]:
            print("\n".join(result["failures"]))
            raise SystemExit(1)
        print(f"PASS {args.exercise}: {result['tests']} tests")
        return

    body = (ROOT / "index.mdx").read_text()
    fences = list(FENCE.finditer(body))
    standalone = {"minimal.py", "grouped.py", "nested.py", "debug_registration.py"}
    for index, fence in enumerate(fences):
        if fence[1] != "python":
            continue
        title = re.search(r'title="([^"]+\.py)"', fence[2])
        if not title:
            raise AssertionError("Each Python example must name its included file")
        filename = title[1]
        check_equal(f"source {filename}", (ROOT / filename).read_text().rstrip(), fence[3])
        if filename not in standalone and filename != "bookshop/check.py":
            continue
        expected = next(item[3] for item in fences[index + 1:] if item[1] == "output")
        command = ["-m", "bookshop.check"] if filename == "bookshop/check.py" else [filename]
        check_equal(f"output {filename}", run_python(command), expected)

    questions = yaml.safe_load((ROOT / "quiz.yaml").read_text())["questions"]
    for question in questions:
        if question["type"] == "output":
            expected = next(option["text"] for option in question["options"] if option.get("correct"))
            check_equal(f"quiz {question['id']}", run_python(["-c", question["code"]]), expected)

    for exercise in exercises:
        if "tests" in exercise:
            solution = exercise_result(exercise["solution"], exercise["tests"])
            starter = exercise_result(exercise["starter"], exercise["tests"])
            assert not solution["failures"], solution["failures"]
            assert starter["failures"], f"Starter passed: {exercise['id']}"
            print(f"PASS exercise {exercise['id']}: solution passes; starter fails")
        if exercise["kind"] == "code-reading":
            source = next(f[3] for f in FENCE.finditer(exercise["prompt"]) if f[1] == "python")
            actual = run_python(["-c", source])
            assert actual in exercise["answer"], actual
            print(f"PASS reading exercise {exercise['id']}")
    print("All lesson checks passed")


if __name__ == "__main__":
    main()
