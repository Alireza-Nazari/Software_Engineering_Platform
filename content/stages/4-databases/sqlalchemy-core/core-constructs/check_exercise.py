"""Run one lesson exercise locally against a learner's Python submission.

Install SQLAlchemy==2.1.10 and PyYAML in a Python environment outside this folder.
Copy a starter into your own working folder, then run:
    python3 /path/to/lesson/check_exercise.py find-available /path/to/answer.py

The exercise ID is one of fix-targeted-update, find-available, or register-batch.
The runner executes the submission and the tests stored in exercises.yaml.
It prints one line per test and exits nonzero if any test fails.
"""

import argparse
from pathlib import Path
from typing import Any

import yaml


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise_id")
    parser.add_argument("submission", type=Path)
    args = parser.parse_args()
    data = yaml.safe_load(Path(__file__).with_name("exercises.yaml").read_text())
    exercise = next((item for item in data["exercises"] if item["id"] == args.exercise_id), None)
    if exercise is None or "tests" not in exercise:
        parser.error("Choose an exercise with automatic tests: fix-targeted-update, find-available, register-batch")

    namespace: dict[str, Any] = {"__name__": "__exercise__"}
    try:
        exec(compile(args.submission.read_text(), str(args.submission), "exec"), namespace)
        exec(compile(exercise["tests"], "exercise_tests.py", "exec"), namespace)
    except Exception as error:
        print(f"FAIL loading: {type(error).__name__}: {error}")
        return 1

    failures = 0
    for name, function in sorted(namespace.items()):
        if name.startswith("test_") and callable(function):
            try:
                function()
            except Exception as error:
                failures += 1
                print(f"FAIL {name}: {type(error).__name__}: {error}")
            else:
                print(f"PASS {name}")
    return int(failures > 0)


if __name__ == "__main__":
    raise SystemExit(main())
