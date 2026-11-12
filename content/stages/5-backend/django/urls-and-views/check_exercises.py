"""Run one lesson exercise's tests against a learner's Python file."""

import argparse
import runpy
from pathlib import Path

import yaml


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise_id")
    parser.add_argument("attempt", type=Path)
    args = parser.parse_args()
    data_path = Path(__file__).with_name("exercises.yaml")
    data = yaml.safe_load(data_path.read_text())
    exercise = next(
        (item for item in data["exercises"] if item["id"] == args.exercise_id), None
    )
    if exercise is None or "tests" not in exercise:
        parser.error("Choose an exercise ID with automatic tests")
    namespace = runpy.run_path(str(args.attempt))
    # Execute the local lesson's tests in the learner file's namespace.
    exec(compile(exercise["tests"], "exercise_tests.py", "exec"), namespace)  # noqa: S102
    tests = sorted(name for name in namespace if name.startswith("test_") and callable(namespace[name]))
    passed = 0
    for name in tests:
        try:
            namespace[name]()
        except Exception as error:  # noqa: BLE001 - report each test failure and continue
            print(f"FAIL {name}: {type(error).__name__}: {error}")
        else:
            passed += 1
            print(f"PASS {name}")
    print(f"{passed}/{len(tests)} tests passed")
    return 0 if tests and passed == len(tests) else 1


if __name__ == "__main__":
    raise SystemExit(main())
