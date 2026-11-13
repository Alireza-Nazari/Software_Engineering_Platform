"""Verify this lesson's terminal transcript, quiz output, and exercise tests.

Run from any directory with Python 3.13, Node.js, npm, zsh, and the repository's
existing node_modules available. The npm lab needs registry access. All temporary
project files and npm cache entries stay inside this lesson and are removed.
"""

from __future__ import annotations

import difflib
from itertools import product
import json
from pathlib import Path
import re
import shutil
import subprocess


LESSON = Path(__file__).resolve().parent
ROOT = LESSON.parents[4]


def read_yaml(name: str) -> dict:
    parser = """
import fs from 'node:fs';
import YAML from 'yaml';
console.log(JSON.stringify(YAML.parse(fs.readFileSync(process.argv[1], 'utf8'))));
"""
    result = subprocess.run(
        ["node", "--input-type=module", "-e", parser, str(LESSON / name)],
        cwd=ROOT, check=True, capture_output=True, text=True,
    )
    return json.loads(result.stdout)


def check_terminal() -> None:
    source = (LESSON / "index.mdx").read_text()
    fences = list(re.finditer(r"^```(\w+)[^\n]*\n(.*?)^```[ \t]*$", source, re.M | re.S))
    commands: list[str] = []
    outputs: list[str] = []
    for position, fence in enumerate(fences):
        if fence.group(1) == "json":
            manifest = json.loads(fence.group(2))
            assert manifest["dependencies"] == {"format-kit": "^2.4.1"}
        if fence.group(1) != "bash":
            continue
        following = fences[position + 1]
        assert following.group(1) == "output", "Each terminal block needs expected output."
        commands.append(fence.group(2))
        outputs.append(following.group(2))

    assert commands, "No terminal blocks found."
    separator = "__SEMVER_LESSON_BLOCK_END__"
    script = "\n".join(
        command + f"\nprintf '%s\\n' '{separator}'\n" for command in commands
    )
    before = set(LESSON.glob("semver-lab.*"))
    try:
        result = subprocess.run(
            ["zsh", "-f", "-e", "-u"],
            input=script, cwd=LESSON,
            capture_output=True, text=True, timeout=120,
        )
        assert result.returncode == 0, result.stderr
        actual_blocks = result.stdout.split(separator + "\n")
        assert actual_blocks.pop() == "", "Unexpected trailing terminal output."
        assert len(actual_blocks) == len(outputs), "A terminal block did not finish."
        for number, (expected, actual) in enumerate(zip(outputs, actual_blocks), 1):
            if expected.rstrip() != actual.rstrip():
                difference = "\n".join(difflib.unified_diff(
                    expected.splitlines(), actual.splitlines(),
                    fromfile=f"block {number}: lesson output",
                    tofile=f"block {number}: actual output", lineterm="",
                ))
                raise AssertionError(difference)
        print(f"Terminal: {len(commands)} blocks match their recorded output.")
        print("JSON: illustrative manifest parses correctly; fictional package is not installed.")
        created = set(LESSON.glob("semver-lab.*")) - before
        assert len(created) == 1, "Expected one disposable npm project."
        lab = created.pop()
        check_caret_model(lab)
        check_missing_lock(lab)
    finally:
        for path in set(LESSON.glob("semver-lab.*")) - before:
            if path.is_dir() and not path.is_symlink():
                shutil.rmtree(path)


def check_caret_model(lab: Path) -> None:
    """Compare the teaching model to the installed npm range library."""
    exercise = next(item for item in read_yaml("exercises.yaml")["exercises"]
                    if item["id"] == "repair-caret-boundary")
    namespace: dict = {}
    exec(compile(exercise["solution"], exercise["id"], "exec"), namespace)
    versions = [".".join(map(str, parts)) for parts in product((0, 1, 2, 9, 10), repeat=3)]
    cases = list(product(versions, versions))
    program = """
const fs = require('node:fs');
const semver = require('semver');
const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(cases.map(([version, base]) => semver.satisfies(version, '^' + base))));
"""
    result = subprocess.run(
        ["node", "--input-type=commonjs", "-e", program], cwd=lab,
        input=json.dumps(cases), capture_output=True, text=True, check=True,
    )
    for (version, base), expected in zip(cases, json.loads(result.stdout), strict=True):
        assert namespace["allows_caret"](version, base) == expected, (version, base)
    print(f"Caret model: {len(cases)} stable-version pairs agree with semver 7.7.3.")


def check_missing_lock(lab: Path) -> None:
    """Confirm that npm ci cannot use node_modules as a replacement for a lock."""
    import os

    manifest_before = (lab / "package.json").read_bytes()
    lock_path = lab / "package-lock.json"
    lock_before = lock_path.read_bytes()
    lock_path.unlink()
    try:
        result = subprocess.run(
            ["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"],
            cwd=lab, capture_output=True, text=True, timeout=30,
            env={**os.environ, "npm_config_cache": str(lab / ".npm-cache"),
                 "npm_config_update_notifier": "false"},
        )
        assert result.returncode != 0, "npm ci unexpectedly accepted a missing lock."
        assert "existing package-lock.json" in result.stderr, result.stderr
        assert not lock_path.exists(), "npm ci wrote a new lock."
        assert (lab / "package.json").read_bytes() == manifest_before
        print("Missing lock: npm ci rejects it without rewriting project files.")
    finally:
        lock_path.write_bytes(lock_before)


def check_exercises() -> None:
    exercises = read_yaml("exercises.yaml")["exercises"]
    for exercise in exercises:
        if exercise["kind"] == "code-reading":
            code = re.search(r"```python\n(.*?)```", exercise["prompt"], re.S)
            expected = re.search(r"```text\n(.*?)```", exercise["answer"], re.S)
            assert code and expected, "Code-reading exercise needs code and an output answer."
            result = subprocess.run(
                ["python3", "-I", "-c", code.group(1)], cwd=LESSON,
                check=True, capture_output=True, text=True,
            )
            assert result.stdout.strip() == expected.group(1).strip(), exercise["id"]
            print(f"{exercise['id']}: code-reading output verified.")
        if "tests" not in exercise:
            continue
        for variant in ("solution", "starter"):
            namespace: dict = {}
            exec(compile(exercise[variant], exercise["id"], "exec"), namespace)
            exec(compile(exercise["tests"], "exercise tests", "exec"), namespace)
            tests = [(name, function) for name, function in namespace.items()
                     if name.startswith("test_") and callable(function)]
            assert tests, f"No tests for {exercise['id']}"
            failures: list[str] = []
            for name, function in tests:
                try:
                    function()
                except AssertionError as error:
                    failures.append(f"{name}: {type(error).__name__}: {error}")
            if variant == "solution":
                assert not failures, "\n".join(failures)
            else:
                assert failures, f"Starter passed all tests: {exercise['id']}"
            print(f"{exercise['id']} {variant}: {len(tests) - len(failures)}/{len(tests)} tests pass.")


def check_quiz() -> None:
    questions = read_yaml("quiz.yaml")["questions"]
    checked = 0
    for question in questions:
        if question["type"] != "output":
            continue
        result = subprocess.run(
            ["python3", "-I", "-c", question["code"]],
            cwd=LESSON, check=True, capture_output=True, text=True,
        )
        expected = next(option["text"] for option in question["options"] if option.get("correct"))
        assert result.stdout.strip() == expected.strip(), question["id"]
        checked += 1
    print(f"Quiz: {checked} output question verified.")


if __name__ == "__main__":
    check_terminal()
    check_exercises()
    check_quiz()
