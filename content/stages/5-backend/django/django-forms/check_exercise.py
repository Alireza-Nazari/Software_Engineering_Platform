"""Export an exercise starter or run its tests against a local attempt."""

# This test runner deliberately executes local Python and reports arbitrary test exceptions.
# ruff: noqa: S102, BLE001

import argparse
from pathlib import Path
from typing import Any

import yaml


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", help="Exercise id from exercises.yaml")
    parser.add_argument("attempt", type=Path, help="Your Python attempt file")
    parser.add_argument("--starter", action="store_true", help="Create the attempt from its starter")
    args = parser.parse_args()
    catalog = yaml.safe_load(Path(__file__).with_name("exercises.yaml").read_text())
    exercise = next((item for item in catalog["exercises"] if item["id"] == args.exercise), None)
    if exercise is None or "tests" not in exercise:
        parser.error("Choose an exercise with code tests: fix-empty-post, implement-workshop-form, or prepare-model-edit.")
    if args.starter:
        try:
            with args.attempt.open("x") as target:
                target.write(exercise["starter"])
        except FileExistsError:
            parser.error("The attempt file already exists; choose a new filename to keep your work.")
        print(f"Created {args.attempt.name}")
        return 0

    namespace: dict[str, Any] = {"__name__": "__attempt__", "__file__": str(args.attempt.resolve())}
    try:
        exec(compile(args.attempt.read_text(), str(args.attempt), "exec"), namespace)
        exec(compile(exercise["tests"], "exercise_tests.py", "exec"), namespace)
    except Exception as error:
        print(f"LOAD FAILED: {type(error).__name__}: {error}")
        return 1

    tests = [(name, test) for name, test in namespace.items() if name.startswith("test_") and callable(test)]
    failed = 0
    for name, test in tests:
        try:
            test()
        except Exception as error:
            failed += 1
            print(f"FAIL {name}: {type(error).__name__}: {error}")
        else:
            print(f"PASS {name}")
    print(f"{len(tests) - failed}/{len(tests)} tests passed")
    return 1 if failed or not tests else 0


if __name__ == "__main__":
    raise SystemExit(main())
