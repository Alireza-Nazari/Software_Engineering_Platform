"""Run the lesson's real-Django exercises in separate, in-memory processes."""
from __future__ import annotations

import argparse
import ast
from pathlib import Path
import subprocess
import sys
from typing import TypedDict, cast

import yaml


class Exercise(TypedDict, total=False):
    id: str
    title: str
    starter: str
    solution: str
    tests: str


ROOT = Path(__file__).resolve().parent


def check(exercise: Exercise, source: str) -> bool:
    tests = exercise["tests"]
    names = [
        item.name
        for item in ast.parse(tests).body
        if isinstance(item, ast.FunctionDef) and item.name.startswith("test_")
    ]
    if not names:
        raise ValueError("Exercise has no test functions")
    success = True
    for name in names:
        # A new process gives each test a fresh app registry and in-memory database.
        program = source + "\n" + tests + f"\n{name}()\n"
        result = subprocess.run(
            [sys.executable, "-B", "-c", program], cwd=ROOT,
            text=True, capture_output=True, timeout=30, check=False,
        )
        passed = result.returncode == 0
        success = success and passed
        print(f"{'PASS' if passed else 'FAIL'} {exercise['id']}::{name}")
        if not passed:
            print(result.stderr.strip())
    return success


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", nargs="?", help="Exercise ID, or all")
    parser.add_argument("--list", action="store_true", help="List executable exercises")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--file", type=Path, help="Your Python answer file")
    source.add_argument("--solution", action="store_true", help="Check reference solutions")
    source.add_argument("--starter", action="store_true", help="Check the unfinished starters")
    args = parser.parse_args()
    document = cast(dict[str, list[Exercise]], yaml.safe_load((ROOT / "exercises.yaml").read_text()))
    exercises = [item for item in document["exercises"] if "tests" in item]
    if args.list:
        for item in exercises:
            print(f"{item['id']}: {item['title']}")
        return 0
    selected = [item for item in exercises if args.exercise in (item["id"], "all")]
    if not selected:
        parser.error("Choose an exercise ID from --list, or all")
    if args.file and len(selected) != 1:
        parser.error("--file requires one exercise ID")
    if not (args.file or args.solution or args.starter):
        parser.error("Choose --file, --solution, or --starter")
    outcomes = []
    for item in selected:
        code = args.file.read_text() if args.file else item["solution" if args.solution else "starter"]
        outcomes.append(check(item, code))
    return 0 if all(outcomes) else 1


if __name__ == "__main__":
    raise SystemExit(main())
