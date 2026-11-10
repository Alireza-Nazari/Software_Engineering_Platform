"""Create a disposable Git example beside this file and print its review views."""

import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


def demonstrate() -> None:
    # Ignore inherited repository selectors and personal Git configuration.
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env.update({"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull})
    with TemporaryDirectory(prefix="self-review-demo-", dir=Path(__file__).parent) as folder:
        root = Path(folder)

        def git(*args: str) -> str:
            result = subprocess.run(
                ["git", *args], cwd=root, env=env, check=True,
                capture_output=True, text=True,
            )
            return result.stdout.rstrip("\n")

        git("init", "--quiet", "--initial-branch=main", "--template=")
        git("config", "user.name", "Review Demo")
        git("config", "user.email", "demo@example.invalid")
        git("config", "commit.gpgsign", "false")
        before = (
            "def can_reserve(used: int, requested: int, limit: int) -> bool:\n"
            "    return used + requested < limit\n"
        )
        (root / "quota.py").write_text(before, encoding="utf-8")
        git("add", "quota.py")
        git("commit", "--quiet", "-m", "Record initial capacity rule")
        git("switch", "--quiet", "-c", "fix-capacity")
        after = before.replace("< limit", "<= limit")
        (root / "quota.py").write_text(after, encoding="utf-8")
        git("add", "quota.py")
        git("commit", "--quiet", "-m", "Accept reservations at exact capacity")
        (root / "quota.py").write_text("# Counts are nonnegative integers.\n" + after, encoding="utf-8")
        (root / "test_quota.py").write_text(
            "from quota import can_reserve\n\n"
            "def test_exact_capacity() -> None:\n"
            "    assert can_reserve(8, 2, 10) is True\n",
            encoding="utf-8",
        )
        git("add", "test_quota.py")
        (root / "review-notes.txt").write_text("Inspect the booking caller.\n", encoding="utf-8")
        commands = [
            ["status", "--short", "--untracked-files=all"],
            ["diff", "--name-only"],
            ["diff", "--cached", "--name-only"],
            ["diff", "--name-only", "main...HEAD"],
            ["diff", "--check", "main...HEAD"],
        ]
        for command in commands:
            print("$ git " + " ".join(command))
            print(git(*command) or "(no output)")


if __name__ == "__main__":
    demonstrate()
