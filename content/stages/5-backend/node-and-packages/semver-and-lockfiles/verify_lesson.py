"""Verify this lesson's transcript, Stepper states, update workflow, and exercises.

Run from any directory with Python 3.13, Node.js, npm, zsh, and the repository's
existing node_modules available. The npm lab needs registry access. All temporary
project files and npm cache entries stay inside this lesson and are removed.
"""

from __future__ import annotations

import difflib
from itertools import product
import json
import os
from pathlib import Path
import re
import shlex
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
    illustrative = re.search(r'^```json[^\n]*\n(.*?)^```', source, re.M | re.S)
    assert illustrative, "Missing illustrative manifest."
    assert json.loads(illustrative.group(1))["dependencies"] == {"format-kit": "^2.4.1"}
    laboratory = source.split("## Code laboratory\n", 1)[1].split("\n## Mental model", 1)[0]
    fences = list(re.finditer(r"^```(\w+)[^\n]*\n(.*?)^```[ \t]*$", laboratory, re.M | re.S))
    commands: list[str] = []
    outputs: list[str] = []
    for position, fence in enumerate(fences):
        if fence.group(1) != "bash":
            continue
        assert position + 1 < len(fences), "Terminal block is missing expected output."
        following = fences[position + 1]
        assert following.group(1) == "output", "Each terminal block needs expected output."
        commands.append(fence.group(2))
        outputs.append(following.group(2))

    assert commands, "No terminal blocks found."
    separator = "__SEMVER_LESSON_BLOCK_END__"
    script = ""
    for number, command in enumerate(commands, 1):
        script += command
        if number in (3, 4, 5):
            # Capture the real file state without adding to the displayed transcript.
            script += f"""
node --input-type=commonjs <<'JS'
const fs = require('node:fs');
const manifest = require('./package.json');
const lock = require('./package-lock.json');
fs.writeFileSync('stepper-{number - 2}.json', JSON.stringify([
  manifest.dependencies.semver,
  lock.packages[''].dependencies.semver,
  lock.packages['node_modules/semver'].version,
]));
JS
"""
        script += f"\nprintf '%s\\n' '{separator}'\n"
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
        check_stepper(source, lab)
        check_caret_model(lab)
        check_missing_lock(lab)
        check_update_workflow(source, lab)
    finally:
        for path in set(LESSON.glob("semver-lab.*")) - before:
            if path.is_dir() and not path.is_symlink():
                shutil.rmtree(path)


def check_stepper(source: str, lab: Path) -> None:
    stepper = re.search(r"<Stepper\b.*?</Stepper>", source, re.S)
    assert stepper, "Missing state walkthrough."
    states = re.findall(r"^```text\n(.*?)^```", stepper.group(), re.M | re.S)
    assert len(states) == 3, "The walkthrough needs three file states."
    for number, state in enumerate(states, 1):
        expected = re.findall(r' = "([^"]+)"$', state, re.M)
        actual = json.loads((lab / f"stepper-{number}.json").read_text())
        assert expected == actual, f"Stepper state {number}: {expected} != {actual}"
    print("Stepper: all three manifest, root requirement, and locked version states verified.")


def check_update_workflow(source: str, lab: Path) -> None:
    """Run the displayed workflow against a bounded range with an available update."""
    practice = source.split("## In practice\n", 1)[1].split("\n## Design perspective", 1)[0]
    block = re.search(r"^```bash[^\n]*\n(.*?)^```", practice, re.M | re.S)
    assert block, "Missing copyable update workflow."
    commands = [shlex.split(line) for line in block.group(1).splitlines()
                if line.strip() and not line.lstrip().startswith("#")]
    assert [command[:2] for command in commands] == [
        ["npm", "outdated"], ["npm", "update"], ["npm", "install"], ["npm", "audit"],
    ]
    project = lab / "update-workflow"
    project.mkdir()
    manifest_path = project / "package.json"
    lock_path = project / "package-lock.json"
    manifest_path.write_text(json.dumps({"name": "update-workflow", "version": "1.0.0",
                                         "private": True}))
    environment = {**os.environ, "npm_config_cache": str(lab / ".npm-cache"),
                   "npm_config_update_notifier": "false", "npm_config_ignore_scripts": "true",
                   "npm_config_fund": "false"}

    def run(command: list[str], allowed: tuple[int, ...] = (0,)) -> subprocess.CompletedProcess:
        command_env = {**environment, "npm_config_json": str(command[1] in ("outdated", "audit")).lower()}
        result = subprocess.run(command, cwd=project, env=command_env,
                                capture_output=True, text=True, timeout=60)
        assert result.returncode in allowed, result.stdout + result.stderr
        return result

    run(["npm", "install", "--save-exact", "--no-audit", "semver@7.7.1"])
    run(["npm", "pkg", "set", "dependencies.semver=>=7.7.1 <=7.7.2"])
    run(["npm", "install", "--no-audit"])
    manifest_before = manifest_path.read_bytes()
    lock_before = lock_path.read_bytes()
    # JSON output avoids depending on table spacing, timings, or today's latest release.
    report = json.loads(run(commands[0], (1,)).stdout)
    assert report["semver"]["current"] == "7.7.1", report
    assert report["semver"]["wanted"] == "7.7.2", report
    assert re.fullmatch(r"\d+\.\d+\.\d+", report["semver"]["latest"]), report
    assert manifest_path.read_bytes() == manifest_before
    assert lock_path.read_bytes() == lock_before

    run(commands[1])
    assert manifest_path.read_bytes() == manifest_before, "npm update changed the declaration."
    assert lock_path.read_bytes() != lock_before, "npm update did not rewrite the lock."
    lock = json.loads(lock_path.read_text())
    assert lock["packages"][""]["dependencies"]["semver"] == ">=7.7.1 <=7.7.2"
    assert lock["packages"]["node_modules/semver"]["version"] == "7.7.2"
    assert json.loads((project / "node_modules/semver/package.json").read_text())["version"] == "7.7.2"

    run(commands[2])
    assert json.loads(manifest_path.read_text())["dependencies"]["semver"] == "7.7.3"
    lock = json.loads(lock_path.read_text())
    assert lock["packages"][""]["dependencies"]["semver"] == "7.7.3"
    assert lock["packages"]["node_modules/semver"]["version"] == "7.7.3"
    assert json.loads((project / "node_modules/semver/package.json").read_text())["version"] == "7.7.3"
    manifest_before, lock_before = manifest_path.read_bytes(), lock_path.read_bytes()
    result = run(commands[3], (0, 1))
    audit = json.loads(result.stdout)
    assert "error" not in audit, audit
    vulnerabilities = audit["metadata"]["vulnerabilities"]["total"]
    assert result.returncode == (1 if vulnerabilities else 0), audit
    assert manifest_path.read_bytes() == manifest_before, "npm audit changed the manifest."
    assert lock_path.read_bytes() == lock_before, "npm audit changed the lock."
    print("Update workflow: outdated columns, in-range update, deliberate install, and audit verified.")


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
        # npm 12 wraps this message after "existing"; compare the diagnostic words.
        diagnostic = " ".join(line.removeprefix("npm error ").strip()
                              for line in result.stderr.splitlines())
        assert "existing package-lock.json" in diagnostic, result.stderr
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
