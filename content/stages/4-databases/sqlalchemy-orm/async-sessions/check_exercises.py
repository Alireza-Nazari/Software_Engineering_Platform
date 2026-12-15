"""Run this lesson's local database exercise tests without creating files."""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any, cast

import yaml  # type: ignore[import-untyped]


def describe_error(error: BaseException) -> str:
    """Keep the useful assertion visible inside TaskGroup failures."""
    if isinstance(error, BaseExceptionGroup):
        details = "; ".join(describe_error(child) for child in error.exceptions)
        return f"{type(error).__name__}: {details}"
    return f"{type(error).__name__}: {error}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--starters", action="store_true", help="Require each starter to fail")
    parser.add_argument("--exercise", help="Run only the exercise with this ID")
    parser.add_argument("--file", type=Path, help="Run a learner solution (requires --exercise)")
    args = parser.parse_args()
    if args.file and (not args.exercise or args.starters):
        parser.error("--file requires --exercise and cannot be combined with --starters")

    data = cast(dict[str, Any], yaml.safe_load(Path(__file__).with_name("exercises.yaml").read_text()))
    exercises = [item for item in data["exercises"] if item.get("tests")]
    if args.exercise:
        exercises = [item for item in exercises if item["id"] == args.exercise]
    if not exercises:
        parser.error("No executable exercise matched")

    success = True
    for exercise in exercises:
        source = args.file.read_text() if args.file else exercise["starter" if args.starters else "solution"]
        namespace: dict[str, Any] = {"__name__": "exercise_attempt"}
        # A syntax/import error is a runner failure, not proof that tests catch the intended bug.
        exec(compile(source, exercise["id"], "exec"), namespace)
        exec(compile(exercise["tests"], exercise["id"] + "_tests", "exec"), namespace)
        tests = [(name, value) for name, value in namespace.items() if name.startswith("test_") and callable(value)]
        if not tests:
            raise ValueError(f"{exercise['id']}: no test functions found")
        failed: list[str] = []
        for name, test in tests:
            try:
                test()
            except Exception as error:
                failed.append(f"{name}: {describe_error(error)}")
        if args.starters:
            passed = bool(failed)
            print(f"{exercise['id']}: starter failed {len(failed)}/{len(tests)} tests (expected at least one)")
        else:
            passed = not failed
            label = "attempt" if args.file else "solution"
            print(f"{exercise['id']}: {label} passed {len(tests) - len(failed)}/{len(tests)} tests")
            for failure in failed:
                print(f"  {failure}")
        success = success and passed
    return 0 if success else 1


if __name__ == "__main__":
    raise SystemExit(main())
