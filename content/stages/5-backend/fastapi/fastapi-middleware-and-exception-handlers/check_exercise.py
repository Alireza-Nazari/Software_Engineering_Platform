"""Run this lesson's automatic tests against a learner's Python file."""

# This local runner executes learner code and reports exceptions as test failures.
# ruff: noqa: S102, BLE001

import argparse
from pathlib import Path

import yaml


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise_id", help="ID from the exercise instructions")
    parser.add_argument("answer", type=Path, help="Your Python answer file")
    args = parser.parse_args()
    source = Path(__file__).with_name("exercises.yaml")
    exercises = yaml.safe_load(source.read_text(encoding="utf-8"))["exercises"]
    exercise = next((item for item in exercises if item["id"] == args.exercise_id), None)
    if exercise is None or not exercise.get("tests"):
        parser.error("Choose an exercise with automatic tests.")

    namespace: dict[str, object] = {"__name__": "__exercise__"}
    try:
        exec(compile(args.answer.read_text(encoding="utf-8"), str(args.answer), "exec"), namespace)
        exec(compile(exercise["tests"], "exercise_tests.py", "exec"), namespace)
    except Exception as exc:
        print(f"FAIL loading answer or tests: {type(exc).__name__}: {exc}")
        return 1

    passed = failed = 0
    for name, test in list(namespace.items()):
        if not name.startswith("test_") or not callable(test):
            continue
        try:
            test()
        except Exception as exc:
            print(f"FAIL {name}: {type(exc).__name__}: {exc}")
            failed += 1
        else:
            print(f"PASS {name}")
            passed += 1
    print(f"{passed} passed, {failed} failed")
    return 0 if passed > 0 and failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
