"""Run this lesson's YAML tests against a local learner attempt.

Usage: python check_exercise.py build-catalog my_solution.py
Dependencies: SQLAlchemy 2.1.10 and PyYAML 6.0.5.
Keep exercises.yaml next to this file. Runs only the supplied attempt and tests.
"""

import argparse
from pathlib import Path
from typing import Any, cast

import yaml


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", choices=("build-catalog", "fix-registry"))
    parser.add_argument("attempt", type=Path)
    args = parser.parse_args()
    exercise_file = Path(__file__).with_name("exercises.yaml")
    document = cast(dict[str, Any], yaml.safe_load(exercise_file.read_text()))
    exercise = next(item for item in document["exercises"] if item["id"] == args.exercise)
    namespace: dict[str, Any] = {"__name__": "learner_attempt"}
    try:
        # Executing the selected learner file and lesson tests is this checker's purpose.
        exec(compile(args.attempt.read_text(), str(args.attempt), "exec"), namespace)  # noqa: S102
        exec(compile(exercise["tests"], str(exercise_file), "exec"), namespace)  # noqa: S102
    except Exception as error:  # noqa: BLE001 - Report any learner-code exception as a failure.
        print(f"Could not load attempt and tests: {type(error).__name__}: {error}")
        return 1

    tests = sorted(name for name in namespace if name.startswith("test_") and callable(namespace[name]))
    passed = 0
    for name in tests:
        try:
            namespace[name]()
        except Exception as error:  # noqa: BLE001 - A failed test must not hide later results.
            print(f"FAIL {name}: {type(error).__name__}: {error}")
        else:
            passed += 1
            print(f"PASS {name}")
    print(f"{passed}/{len(tests)} tests passed")
    return 0 if tests and passed == len(tests) else 1


if __name__ == "__main__":
    raise SystemExit(main())
