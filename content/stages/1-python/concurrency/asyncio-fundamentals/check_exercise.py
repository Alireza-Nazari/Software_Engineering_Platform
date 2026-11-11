"""Run a local submission against this lesson's exported exercise tests."""

import argparse
import json
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", help="Exercise ID from exercises.yaml")
    parser.add_argument("submission", type=Path, help="Your Python solution file")
    args = parser.parse_args()
    cases = json.loads(Path(__file__).with_name("exercise-tests.json").read_text())
    if args.exercise not in cases:
        parser.error("Unknown exercise. Choose: " + ", ".join(cases))
    namespace: dict[str, object] = {"__name__": "submission"}
    exec(compile(args.submission.read_text(), str(args.submission), "exec"), namespace)
    exec(compile(cases[args.exercise], "exercise_tests", "exec"), namespace)
    passed = failed = 0
    for name, test in list(namespace.items()):
        if not name.startswith("test_") or not callable(test):
            continue
        try:
            test()
        except Exception as error:
            failed += 1
            print(f"FAIL {name}: {type(error).__name__}: {error}")
        else:
            passed += 1
            print(f"PASS {name}")
    print(f"{passed} passed, {failed} failed")
    return int(failed > 0)


if __name__ == "__main__":
    raise SystemExit(main())
